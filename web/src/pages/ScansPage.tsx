import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clearScans, deleteScan } from '../state/history';
import { useScans } from '../state/useScans';
import { ScanList } from '../ui/ScanList';
import { BackIcon } from '../ui/icons';

export function ScansPage() {
  const navigate = useNavigate();
  const { scans, failed, reload } = useScans();
  const [confirm, setConfirm] = useState(false);
  async function clear() {
    if (!confirm) return setConfirm(true);
    await clearScans();
    setConfirm(false);
    await reload();
  }
  return (
    <div className="page">
      <button className="iconbtn" onClick={() => navigate('/me')} aria-label="Back">
        <BackIcon />
      </button>
      <h1 className="title">Saved scans</h1>
      {scans === null && <p className="empty">Loading…</p>}
      {scans?.length === 0 && (
        <p className="empty card">
          {failed ? "Can't open saved scans in this browser." : 'Nothing saved yet. Tap Save on a result to keep it.'}
        </p>
      )}
      {scans && scans.length > 0 && (
        <>
          <ScanList scans={scans} onDelete={(id) => void deleteScan(id).then(reload)} />
          <button className="btn ghost" onClick={() => void clear()}>
            {confirm ? 'Tap again to delete everything' : 'Delete all scans'}
          </button>
        </>
      )}
      <p className="note">Up to 100 scans, on this device only. Photos are never saved.</p>
    </div>
  );
}
