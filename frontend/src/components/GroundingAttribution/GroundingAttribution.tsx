import type { ReactElement } from 'react';
import { GROUNDING_SOURCES_LABEL } from '../../constants';
import type { NewsSummarySource } from '../../types/ai.types';
import styles from './GroundingAttribution.module.scss';

interface GroundingAttributionProps {
  sources?: NewsSummarySource[];
  searchEntryHtml?: string | null;
}

export function GroundingAttribution({
  sources = [],
  searchEntryHtml = null,
}: GroundingAttributionProps): ReactElement | null {
  if (sources.length === 0 && !searchEntryHtml) {
    return null;
  }

  return (
    <div className={styles.attribution}>
      {sources.length > 0 && (
        <div className={styles.sources}>
          <p className={styles.sourcesLabel}>{GROUNDING_SOURCES_LABEL}</p>
          <ol className={styles.sourceList}>
            {sources.map((source, index) => (
              <li key={`${source.url}-${index}`}>
                <a href={source.url} target="_blank" rel="noopener noreferrer">
                  {source.title}
                </a>
              </li>
            ))}
          </ol>
        </div>
      )}
      {searchEntryHtml ? (
        <div className={styles.searchEntry} dangerouslySetInnerHTML={{ __html: searchEntryHtml }} />
      ) : null}
    </div>
  );
}
