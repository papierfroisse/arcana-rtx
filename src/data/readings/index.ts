/** All written readings, loaded as one separate chunk: they are long, and the
 * phone must not wait for them before showing the first screen. */
import type {Entry} from './types.ts';
import {BELLINE_1} from './belline1.ts';
import {BELLINE_2,BELLINE_PAIRS} from './belline2.ts';
import {BELLINE_DEPTH,type Depth} from './belline3.ts';

export const WRITTEN:Record<string,Entry>={...BELLINE_1,...BELLINE_2};
export const DEPTH:Record<string,Depth>=BELLINE_DEPTH;
export const PAIRS:Record<string,string>=BELLINE_PAIRS;
