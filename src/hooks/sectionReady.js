import { createContext } from "react";

// Queries outside a deferred section (including drawers and other routes) run immediately.
export const SectionReady = createContext(true);
