import { Skeleton } from "@/components/ui/skeleton";
import useTranslation from "@/hooks/useTranslation";
import styles from "./stats/StatsGrid.module.css";

export default function DashboardLoading() {
  const { t } = useTranslation();
  return (
    <div role="status" aria-label={t("dashboard.loading")}>
      <Skeleton className="h-16 w-full rounded-2xl bg-white" />
      <div className={styles.overview}>
        {[0, 1].map((row) => (
          <div key={row} className="mt-4">
            <Skeleton className="mb-3 h-6 w-44 bg-[#dcebe8]" />
            <div className={styles.grid}>
              {[0, 1, 2, 3].map((col) => (
                <div className={styles.card} key={col}>
                  <Skeleton className="mb-3 h-9 w-2/3 rounded-lg" />
                  <Skeleton className="mb-3 h-8 w-1/2" />
                  <Skeleton className="h-4 w-full" />
                  {!row && <Skeleton className="mt-1 h-4 w-full" />}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
