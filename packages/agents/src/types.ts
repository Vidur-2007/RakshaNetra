import type { CaseFile, Lang } from '@akshi/contracts';

/** An earlier case on this device, for "you have seen this before". */
export type EarlierCase = Pick<CaseFile, 'id' | 'verdict' | 'entities' | 'sample'>;

export interface CaseInput {
  text?: string;
  files: File[];
  lang: Lang;
  title?: string;
  /** the person's earlier cases; the Intel agent compares phones, UPI IDs and domains */
  earlierCases?: readonly EarlierCase[];
}
