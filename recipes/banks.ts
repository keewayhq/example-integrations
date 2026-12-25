// List the banks and mobile money networks you can pay out to.
import { keeway } from "./keeway.ts";

const country = process.argv[2] ?? "NG";
const banks = await keeway.banks.list({ country });
console.table(banks.data.map(({ code, name, type }) => ({ code, name, type })));
