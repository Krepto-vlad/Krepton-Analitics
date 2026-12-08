import blackLogoUrl from '../../../assets/krepton-black-master.svg';
import whiteLogoUrl from '../../../assets/krepton-white-master.svg';
import { joinClassNames } from '../../../utils/classNames';
import styles from './BrandLogo.module.scss';

interface BrandLogoProps {
  className?: string;
}

/** K mark. Black stem on a light theme, white stem on a dark theme. Arrows stay green and red. */
export function BrandLogo({ className }: BrandLogoProps) {
  return (
    <span className={joinClassNames(styles.root, className)} aria-hidden="true">
      <img className={styles.forLightTheme} src={blackLogoUrl} alt="" />
      <img className={styles.forDarkTheme} src={whiteLogoUrl} alt="" />
    </span>
  );
}
