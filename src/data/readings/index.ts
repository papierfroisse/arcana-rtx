/** All written readings, loaded as one separate chunk: they are long, and the
 * phone must not wait for them before showing the first screen. */
import type {Depth,Entry} from './types.ts';
import {BELLINE_1} from './belline1.ts';
import {BELLINE_2,BELLINE_PAIRS} from './belline2.ts';
import {BELLINE_DEPTH} from './belline3.ts';
import {BELLINE_PAIRS_MORE} from './belline4.ts';
import {LENORMAND,LENORMAND_DEPTH,LENORMAND_LINKS,LENORMAND_PAIRS} from './lenormand.ts';
import {MARSEILLE,MARSEILLE_DEPTH,MARSEILLE_PAIRS} from './marseille.ts';

export const WRITTEN:Record<string,Entry>={...BELLINE_1,...BELLINE_2,...LENORMAND,...MARSEILLE};
export const DEPTH:Record<string,Depth>={...BELLINE_DEPTH,...LENORMAND_DEPTH,...MARSEILLE_DEPTH};
export const LINKS=LENORMAND_LINKS;
export const PAIRS:Record<string,Record<string,string>>={belline:{...BELLINE_PAIRS,...BELLINE_PAIRS_MORE},lenormand:LENORMAND_PAIRS,marseille:MARSEILLE_PAIRS};
