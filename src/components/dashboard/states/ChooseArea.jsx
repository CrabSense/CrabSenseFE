import { MapPin } from "lucide-react";
import useTranslation from "@/hooks/useTranslation";
import styles from "./SectionState.module.css";

export default function ChooseArea() {
  const { language } = useTranslation();
  function openSelector() {
    const trigger = document.getElementById("farm-area-selector");
    trigger?.focus();
    if (trigger?.getAttribute("aria-expanded") === "false") trigger.click();
  }
  return <button type="button" className={styles.choose} onClick={openSelector}>
    <MapPin size={16} aria-hidden="true" />{language === "en" ? "Choose area" : "Chọn khu nuôi"}
  </button>;
}
