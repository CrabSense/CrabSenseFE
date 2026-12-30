import { createContext, useContext } from "react";

export const AreaContext = createContext(null);

export default function useSelectedArea() {
  const context = useContext(AreaContext);

  if (!context) {
    throw new Error("useSelectedArea must be used inside AreaProvider.");
  }

  return context;
}
