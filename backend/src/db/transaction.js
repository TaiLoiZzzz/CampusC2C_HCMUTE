export function runImmediateTx(db, workFn) {
  const tx = db.transaction(workFn);
  try {
    return tx.immediate();
  } catch (err) {
    if (typeof err?.onRollback === "function") {
      try {
        err.onRollback(db);
      } catch (hookErr) {
        console.error("[Tx onRollback Error]", hookErr.message);
      }
    }
    throw err;
  }
}
