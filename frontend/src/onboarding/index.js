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
  checklistEnabled = !["admin", "super_admin"].includes(role),
  navigate,
  getState,
  getContext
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
    getContext,
    progressStore
  });
  activeService = service;
  await service.init();
  return service;
}
