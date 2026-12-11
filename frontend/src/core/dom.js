import { representarPlantilla } from "./templates.js";

let activoCarouselArrastrar = null;
let arrastrarInitialized = false;
const pestanaTecladoRoots = new WeakSet();

export function descargarBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const vinculo = document.createElement("a");
  vinculo.href = url;
  vinculo.download = filename;
  document.body.append(vinculo);
  vinculo.click();
  vinculo.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function descargarICS(cita, persona) {
  const fecha = cita.fecha.replace(/-/g, "");
  const inicio = `${cita.inicio.replace(":", "")}00`;
  const fin = `${cita.fin.replace(":", "")}00`;
  const resumen = `Cita fisio · ${persona ? persona.iniciales : "Cliente"}`;
  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//FisioClara//PWA//ES",
    "BEGIN:VEVENT",
    `UID:${cita.id}@fisioclara.local`,
    `DTSTART;TZID=America/Bogota:${fecha}T${inicio}`,
    `DTEND;TZID=America/Bogota:${fecha}T${fin}`,
    `SUMMARY:${resumen}`,
    `LOCATION:${cita.lugar}`,
    "DESCRIPTION:Evento generado sin datos clinicos (Ley 1581).",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const suffix = persona ? persona.iniciales.replace(/\./g, "") : "cli";
  descargarBlob(blob, `cita-${cita.fecha}-${suffix}.ics`);
}

export function inicializarCarouselGlobalArrastrar() {
  if (arrastrarInitialized) return;
  arrastrarInitialized = true;

  window.addEventListener("mousemove", (e) => {
    if (!activoCarouselArrastrar) return;
    const dx = e.pageX - activoCarouselArrastrar.startX;
    if (Math.abs(dx) > 12) activoCarouselArrastrar.moved = true;
    activoCarouselArrastrar.track.scrollLeft = activoCarouselArrastrar.startScroll - dx;
  });

  window.addEventListener("mouseup", () => {
    if (activoCarouselArrastrar) {
      const arrastrarRef = activoCarouselArrastrar;
      activoCarouselArrastrar = null;
      if (arrastrarRef.moved) {
        setTimeout(() => {
          arrastrarRef.moved = false;
        }, 0);
      }
    }
  });
}

export function vincularCarousels(root) {
  (root || document).querySelectorAll("[data-carousel]").forEach((shell) => {
    const rastrear = shell.querySelector(".carousel-track");
    const prevBtn = shell.querySelector("[data-car-prev]");
    const siguienteBtn = shell.querySelector("[data-car-next]");
    if (!rastrear || rastrear.dataset.bound === "1") return;
    rastrear.dataset.bound = "1";

    if (prevBtn) prevBtn.innerHTML = representarPlantilla("iconChevronLeft", {});
    if (siguienteBtn) siguienteBtn.innerHTML = representarPlantilla("iconChevronRight", {});

    const actualizarArrows = () => {
      const maxDesplazar = Math.max(0, rastrear.scrollWidth - rastrear.clientWidth);
      const tieneDesbordamiento = maxDesplazar > 2;
      const enInicio = rastrear.scrollLeft <= 2;
      const enFin = rastrear.scrollLeft >= maxDesplazar - 2;
      if (prevBtn) {
        prevBtn.disabled = enInicio;
        prevBtn.style.visibility = tieneDesbordamiento && !enInicio ? "visible" : "hidden";
      }
      if (siguienteBtn) {
        siguienteBtn.disabled = enFin;
        siguienteBtn.style.visibility = tieneDesbordamiento && !enFin ? "visible" : "hidden";
      }
    };

    const activoElemento = rastrear.querySelector(".active, .selected");
    if (activoElemento) {
      const destinoLeft = activoElemento.offsetLeft - rastrear.clientWidth / 2 + activoElemento.offsetWidth / 2;
      rastrear.scrollLeft = Math.max(0, destinoLeft);
    }

    actualizarArrows();
    requestAnimationFrame(actualizarArrows);
    setTimeout(actualizarArrows, 80);

    const desplazarOneOpcion = (direccion) => {
      const opciones = [...rastrear.querySelectorAll(".pill-tab, .chip-opt")];
      const primeroVisibleIndice = opciones.findIndex(
        (opcion) => opcion.offsetLeft + opcion.offsetWidth > rastrear.scrollLeft + 2
      );
      const destino = opciones[primeroVisibleIndice + direccion];
      if (destino) rastrear.scrollTo({ left: destino.offsetLeft, behavior: "smooth" });
    };

    prevBtn?.addEventListener("click", () => desplazarOneOpcion(-1));
    siguienteBtn?.addEventListener("click", () => desplazarOneOpcion(1));
    rastrear.addEventListener("scroll", actualizarArrows, { passive: true });

    rastrear.addEventListener(
      "wheel",
      (e) => {
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          e.preventDefault();
          rastrear.scrollLeft += e.deltaY;
        }
      },
      { passive: false }
    );

    let fueMovido = false;
    rastrear.addEventListener("mousedown", (e) => {
      fueMovido = false;
      activoCarouselArrastrar = {
        track: rastrear,
        startX: e.pageX,
        startScroll: rastrear.scrollLeft,
        get moved() {
          return fueMovido;
        },
        set moved(v) {
          fueMovido = v;
        }
      };
    });

    rastrear.addEventListener(
      "click",
      (e) => {
        if (fueMovido) {
          e.preventDefault();
          e.stopPropagation();
          fueMovido = false;
        }
      },
      true
    );
  });
}

export function vincularPestanaTecladoNavegacion(root = document) {
  if (pestanaTecladoRoots.has(root)) return;
  pestanaTecladoRoots.add(root);

  root.addEventListener("keydown", (evento) => {
    const actualPestana = evento.target.closest?.('[role="tab"]');
    const tablist = actualPestana?.closest('[role="tablist"]');
    if (!actualPestana || !tablist) return;

    const tabs = [...tablist.querySelectorAll('[role="tab"]:not([disabled])')];
    const actualIndice = tabs.indexOf(actualPestana);
    if (actualIndice < 0 || tabs.length < 2) return;

    const vertical = tablist.getAttribute("aria-orientation") === "vertical";
    let siguienteIndice;
    if (evento.key === "Home") siguienteIndice = 0;
    else if (evento.key === "End") siguienteIndice = tabs.length - 1;
    else if (!vertical && evento.key === "ArrowRight") siguienteIndice = (actualIndice + 1) % tabs.length;
    else if (!vertical && evento.key === "ArrowLeft") siguienteIndice = (actualIndice - 1 + tabs.length) % tabs.length;
    else if (vertical && evento.key === "ArrowDown") siguienteIndice = (actualIndice + 1) % tabs.length;
    else if (vertical && evento.key === "ArrowUp") siguienteIndice = (actualIndice - 1 + tabs.length) % tabs.length;
    else return;

    evento.preventDefault();
    tabs[siguienteIndice].focus();
    tabs[siguienteIndice].click();
  });
}

export function vincularTecladoActivation(root, selector, manejador) {
  root.querySelectorAll(selector).forEach((el) => {
    el.addEventListener("click", (evento) => {
      if (evento.target.closest("button, a, input, select, textarea")) return;
      manejador(el, evento);
    });
    el.addEventListener("keydown", (evento) => {
      if (evento.target !== el) return;
      if (evento.key === "Enter" || evento.key === " ") {
        evento.preventDefault();
        manejador(el, evento);
      }
    });
  });
}
