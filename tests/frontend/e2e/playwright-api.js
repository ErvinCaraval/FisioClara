import { createRequire } from "node:module";

const require = createRequire(new URL("../../../frontend/package.json", import.meta.url));
export const { expect, test: prueba } = require("@playwright/test");
