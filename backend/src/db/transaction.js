// boc tx immediate de khoa ghi luon, tranh 2 sv dat trung 1 cuon sach
export function runImmediateTx(db, workFn) {
  const tx = db.transaction(workFn);
  try {
    return tx.immediate();
  } catch (err) {
    // neu tx bi rollback ma van can luu audit log (vd race cond, idor) thi chay hook nay o ngoai tx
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
