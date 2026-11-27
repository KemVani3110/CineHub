import Image from "next/image";
import styles from "./CatalogBackdrop.module.css";

export default function CatalogBackdrop({ path }: { path?: string }) {
  if (!path) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
      <div className={styles.stage + " relative h-svh max-h-full overflow-clip"}>
        <div className={styles.image + " absolute inset-0"}>
          <Image
            src={"https://image.tmdb.org/t/p/w1280" + path}
            alt=""
            fill
            sizes="100vw"
            className="object-cover object-[57%_center] md:object-center"
          />
        </div>
        <div className="absolute inset-0 bg-[#0D1B2A]/58" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#0D1B2A] via-transparent to-[#0D1B2A]" />
      </div>
    </div>
  );
}

export const catalogBackdropScope = styles.catalog;
