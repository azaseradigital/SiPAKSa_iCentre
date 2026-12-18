import React, { useEffect, useRef } from 'react';
import { ChevronLeft, Printer, Download } from 'lucide-react';
import { LOCATIONS } from '@/utils/monicaShared';
import QRCode from 'qrcode';
import domtoimage from 'dom-to-image-more';

const QR_COLORS = { dark: '#534AB7', light: '#FFFFFF' };

const QrPresensiPage = () => {
  const canvasRefs = useRef<Record<string, HTMLCanvasElement | null>>({});

  useEffect(() => {
    // Generate for standard locations
    LOCATIONS.forEach(loc => {
      const canvas = canvasRefs.current[loc.name];
      if (canvas) {
        QRCode.toCanvas(canvas, `SIPAKSA:${loc.name}`, {
          width: 240,
          margin: 2,
          color: QR_COLORS
        }).catch(err => console.error(`QR error for ${loc.name}:`, err));
      }
    });

    // Generate for Kembali Pondok gate
    const gateCanvas = canvasRefs.current['KEMBALI_PONDOK'];
    if (gateCanvas) {
      QRCode.toCanvas(gateCanvas, 'SIPAKSA:KEMBALI_PONDOK', {
        width: 240,
        margin: 2,
        color: { dark: '#059669', light: '#FFFFFF' }
      }).catch(err => console.error(`QR error for KEMBALI_PONDOK:`, err));
    }
  }, []);

  const handleDownload = (elementId: string, filename: string) => {
    const node = document.getElementById(elementId);
    if (!node) return;

    // Use a scale factor of 3 for crisp, high-resolution text and QR codes
    const scale = 3;
    const style = {
      transform: `scale(${scale})`,
      transformOrigin: 'top left',
      width: `${node.offsetWidth}px`,
      height: `${node.offsetHeight}px`
    };

    domtoimage.toPng(node, {
      bgcolor: '#ffffff',
      width: node.offsetWidth * scale,
      height: node.offsetHeight * scale,
      style: style,
      filter: (el) => {
        // Exclude elements marked as no-print or no-download in the downloaded image
        const classList = (el as Element)?.classList;
        if (classList) {
          if (classList.contains('no-print') || classList.contains('no-download')) {
            return false;
          }
        }
        return true;
      }
    })
    .then((dataUrl) => {
      const link = document.createElement('a');
      link.download = `${filename}.png`;
      link.href = dataUrl;
      link.click();
    })
    .catch((error) => {
      console.error('Download error:', error);
    });
  };

  return (
    <div style={{ minHeight: '100vh', background: '#f5f6f8', padding: '20px' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 28 }}>
        <button onClick={() => window.history.back()} style={{
          background: '#fff', border: '1px solid #e8e6f0', borderRadius: 12, width: 40, height: 40,
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer'
        }}>
          <ChevronLeft size={20} color="#333" />
        </button>
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: 20, fontWeight: 800, color: '#1a1a2e', margin: 0 }}>QR Code Presensi</h1>
          <p style={{ fontSize: 12, color: '#888', margin: 0 }}>Cetak dan tempel di lokasi sekolah / gerbang</p>
        </div>
        <button onClick={() => window.print()} style={{
          background: '#534AB7', color: '#fff', border: 'none', borderRadius: 12,
          padding: '10px 18px', fontSize: 13, fontWeight: 700, cursor: 'pointer',
          display: 'flex', alignItems: 'center', gap: 6
        }}>
          <Printer size={16} /> Cetak
        </button>
      </div>

      {/* QR Cards */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, justifyContent: 'center' }}>
        {LOCATIONS.map(loc => {
          const cardId = `qr-card-${loc.name.replace(/\s+/g, '-')}`;
          return (
            <div key={loc.name} id={cardId} style={{
              background: '#fff', borderRadius: 24, border: '2px solid #e8e6f0',
              padding: '28px 24px', width: 320, textAlign: 'center',
              boxShadow: '0 8px 32px rgba(83,74,183,0.06)', pageBreakInside: 'avoid'
            }}>
              <p style={{ fontSize: 18, fontWeight: 800, color: '#534AB7', marginBottom: 4 }}>{loc.name}</p>
              <p style={{ fontSize: 10, color: '#888', textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 600, marginBottom: 18 }}>
                Presensi Harian (GPS + QR)
              </p>

              <div style={{
                display: 'inline-block', padding: 14, borderRadius: 16,
                border: '3px solid #534AB7', background: '#fff', marginBottom: 14
              }}>
                <canvas
                  ref={el => { canvasRefs.current[loc.name] = el; }}
                  style={{ display: 'block' }}
                />
              </div>

              <p className="no-download" style={{ fontSize: 10, color: '#bbb', fontFamily: 'monospace', marginBottom: 14, wordBreak: 'break-all' }}>
                SIPAKSA:{loc.name}
              </p>

              <div style={{
                background: '#f5f3ff', borderRadius: 12, padding: '12px 16px',
                fontSize: 11, color: '#534AB7', fontWeight: 600, lineHeight: 1.7, textAlign: 'left'
              }}>
                <ol style={{ paddingLeft: 16, margin: 0 }}>
                  <li>Buka aplikasi <b>iCentre At Tauhid</b></li>
                  <li>Masuk ke menu <b>Presensi Harian</b></li>
                  <li>Tekan <b>"Mulai Pindai"</b></li>
                  <li>Arahkan kamera ke QR Code ini</li>
                  <li>Pilih jenis absen</li>
                  <li>Scan lagi saat pulang untuk check-out</li>
                </ol>
              </div>

              {/* Download Button */}
              <button
                className="no-print"
                onClick={() => handleDownload(cardId, `QR_${loc.name.replace(/\s+/g, '_')}`)}
                style={{
                  marginTop: 18, width: '100%', padding: '10px 12px', background: '#f5f3ff',
                  border: '1px solid #ddd6fe', borderRadius: 12, color: '#534AB7',
                  fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex',
                  alignItems: 'center', justifyContent: 'center', gap: 6, transition: 'all 0.2s'
                }}
              >
                <Download size={14} /> Unduh Gambar
              </button>
            </div>
          );
        })}

        {/* Special Gate QR Card for Kembali Pondok */}
        <div id="qr-card-KEMBALI_PONDOK" style={{
          background: '#fff', borderRadius: 24, border: '2px solid #e2e8f0',
          padding: '28px 24px', width: 320, textAlign: 'center',
          boxShadow: '0 8px 32px rgba(5,150,105,0.06)', pageBreakInside: 'avoid'
        }}>
          <p style={{ fontSize: 18, fontWeight: 800, color: '#059669', marginBottom: 4 }}>Gerbang Pondok</p>
          <p style={{ fontSize: 10, color: '#888', textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 600, marginBottom: 18 }}>
            Check-In Kembali Pondok (Wali Santri)
          </p>

          <div style={{
            display: 'inline-block', padding: 14, borderRadius: 16,
            border: '3px solid #059669', background: '#fff', marginBottom: 14
          }}>
            <canvas
              ref={el => { canvasRefs.current['KEMBALI_PONDOK'] = el; }}
              style={{ display: 'block' }}
            />
          </div>

          <p className="no-download" style={{ fontSize: 10, color: '#bbb', fontFamily: 'monospace', marginBottom: 14, wordBreak: 'break-all' }}>
            SIPAKSA:KEMBALI_PONDOK
          </p>

          <div style={{
            background: '#ecfdf5', borderRadius: 12, padding: '12px 16px',
            fontSize: 11, color: '#059669', fontWeight: 600, lineHeight: 1.7, textAlign: 'left'
          }}>
            <ol style={{ paddingLeft: 16, margin: 0 }}>
              <li>Buka aplikasi <b>iCentre At Tauhid</b> di HP Wali</li>
              <li>Masuk ke <b>Dashboard Wali Santri</b></li>
              <li>Klik tombol <b>"Pindai QR Gate"</b></li>
              <li>Arahkan kamera ke QR Code ini di Meja Petugas</li>
              <li>Sistem akan mencatat kedatangan santri.</li>
            </ol>
          </div>

          {/* Download Button */}
          <button
            className="no-print"
            onClick={() => handleDownload('qr-card-KEMBALI_PONDOK', 'QR_Gerbang_Pondok')}
            style={{
              marginTop: 18, width: '100%', padding: '10px 12px', background: '#ecfdf5',
              border: '1px solid #a7f3d0', borderRadius: 12, color: '#059669',
              fontSize: 12, fontWeight: 700, cursor: 'pointer', display: 'flex',
              alignItems: 'center', justifyContent: 'center', gap: 6, transition: 'all 0.2s'
            }}
          >
            <Download size={14} /> Unduh Gambar
          </button>
        </div>
      </div>

      {/* Print Styles */}
      <style>{`
        @media print {
          button { display: none !important; }
          .no-print { display: none !important; }
          div[style*="min-height"] { padding: 10px !important; background: #fff !important; }
        }
      `}</style>
    </div>
  );
};

export default QrPresensiPage;
