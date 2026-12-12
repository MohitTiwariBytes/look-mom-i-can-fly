import styles from "./page.module.css";
import IntroStitch from "@/Sections/IntroStitch/IntroStitch";

export default function Home() {
  return (
    <div className={styles.page}>
      <IntroStitch />
    </div>
  );
}
