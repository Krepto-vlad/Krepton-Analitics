import { Link } from 'react-router-dom';
import {
  NOT_FOUND_CODE_LABEL,
  NOT_FOUND_HOME_LABEL,
  NOT_FOUND_MESSAGE,
  NOT_FOUND_SMILEY_SRC,
  NOT_FOUND_STATUS_DIGIT,
  NOT_FOUND_TITLE,
  ROUTES,
} from '../../constants';
import { NOT_FOUND_SEO_METADATA } from '../../constants/seo';
import { BrandLogo } from '../../components/brand/BrandLogo/BrandLogo';
import { toCssCustomProperties } from '../../utils/cssCustomProperties';
import { usePageSeo } from '../../hooks/usePageSeo';
import styles from './NotFoundPage.module.scss';

export function NotFoundPage() {
  usePageSeo(NOT_FOUND_SEO_METADATA);

  return (
    <main className={styles.page}>
      <div className={styles.content}>
        <Link to={ROUTES.HOME} className={styles.brandLink} aria-label="Krepton Analytics">
          <BrandLogo />
        </Link>
        <p className={styles.code} aria-label={NOT_FOUND_CODE_LABEL}>
          <span className={styles.digit} aria-hidden="true">
            {NOT_FOUND_STATUS_DIGIT}
          </span>
          <span
            className={styles.smiley}
            style={toCssCustomProperties({
              '--not-found-smiley-url': `url("${NOT_FOUND_SMILEY_SRC}")`,
            })}
            aria-hidden="true"
          />
          <span className={styles.digit} aria-hidden="true">
            {NOT_FOUND_STATUS_DIGIT}
          </span>
        </p>
        <h1 className={styles.title}>{NOT_FOUND_TITLE}</h1>
        <p className={styles.message}>{NOT_FOUND_MESSAGE}</p>
        <Link to={ROUTES.HOME} className={styles.homeButton}>
          {NOT_FOUND_HOME_LABEL}
        </Link>
      </div>
    </main>
  );
}
