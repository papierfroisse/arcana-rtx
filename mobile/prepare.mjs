import {existsSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const cap=(action)=>execFileSync(process.execPath,['node_modules/@capacitor/cli/bin/capacitor',action,'android'],{stdio:'inherit'});
if(!existsSync('android'))cap('add');
cap('sync');
