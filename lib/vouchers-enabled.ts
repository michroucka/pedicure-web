// Kill switch for selling gift vouchers online. false redirects
// /darkovy-poukaz away (see proxy.ts) and hides every link to it. An issued
// voucher's page (/poukaz/[kod]) works regardless - vouchers already exist.
export const VOUCHERS_ENABLED = false;
