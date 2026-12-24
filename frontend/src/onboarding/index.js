import { crearOnboardingProgressStore } from "./core/progress-store.js";
import { crearOnboardingService } from "./core/onboarding-service.js";

let activeService = null;

export async function iniciarOnboarding({
  root,
  helpButton,
  userId,
  role,
  welcomeEnabled = true,
  remoteSyncEnabled = true,
  checklistEnabled = role !== "admin",
  navigate,
  getState
}) {
  activeService?.destroy();
  const progressStore = crearOnboardingProgressStore({
    userId,
    role,
    remoteSyncEnabled
  });
  const service = crearOnboardingService({
    root,
    helpButton,
    role,
    welcomeEnabled,
    checklistEnabled,
    navigate,
    getState,
    progressStore
  });
  await service.init();
  activeService = service;
  return service;
}
