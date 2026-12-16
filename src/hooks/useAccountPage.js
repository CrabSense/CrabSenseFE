import { useState } from "react";
import { accountPage } from "../utils/accountPages.js";

export function useAccountPage(rows, filters) {
  const key = JSON.stringify(filters);
  const [state, setState] = useState({ key, index: 1, size: 10 });
  const page = accountPage(rows, state.key === key ? state.index : 1, state.size);
  if (state.key !== key || state.index !== page.index) {
    setState({ key, index: page.index, size: state.size });
  }
  return { ...page, go: (index, size = state.size) => setState({ key, index, size }) };
}
