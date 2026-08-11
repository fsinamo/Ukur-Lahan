import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { LandProject, MeasurementResult } from '../types';
import { toDMS } from './geoMath';

/**
 * Sanitizes cloned document for html2canvas to prevent "unsupported color function oklch" errors
 */
function sanitizeDocForCanvas(
  clonedDoc: Document,
  originalElement: HTMLElement,
  clonedTarget: HTMLElement
) {
  // 1. Replace oklch(...) in all <style> elements with fallback hex
  const styles = clonedDoc.querySelectorAll('style');
  styles.forEach((style) => {
    if (style.textContent && style.textContent.includes('oklch')) {
      style.textContent = style.textContent.replace(/oklch\([^)]+\)/gi, '#10b981');
    }
  });

  // 2. Explicitly apply computed RGB styles from original elements onto cloned elements
  const origList = [originalElement, ...Array.from(originalElement.querySelectorAll('*'))];
  const cloneList = [clonedTarget, ...Array.from(clonedTarget.querySelectorAll('*'))];

  const safeColor = (colorStr: string) => {
    if (!colorStr || colorStr.includes('oklch')) return '#0f172a';
    return colorStr;
  };

  for (let i = 0; i < Math.min(origList.length, cloneList.length); i++) {
    const orig = origList[i] as HTMLElement;
    const clone = cloneList[i] as HTMLElement;

    if (orig && clone && orig.nodeType === Node.ELEMENT_NODE) {
      try {
        const computed = window.getComputedStyle(orig);

        if (computed.backgroundColor && computed.backgroundColor !== 'rgba(0, 0, 0, 0)') {
          clone.style.backgroundColor = safeColor(computed.backgroundColor);
        }
        if (computed.color) {
          clone.style.color = safeColor(computed.color);
        }
        if (computed.borderColor) {
          clone.style.borderColor = safeColor(computed.borderColor);
        }
      } catch (e) {
        // Skip elements where getComputedStyle fails
      }
    }
  }
}

/**
 * Captures an HTML element as JPEG image download
 */
export async function downloadAsJPEG(
  elementId: string,
  fileName: string = 'Ukur-Lahan-Report.jpg'
): Promise<void> {
  const targetElement = document.getElementById(elementId);
  if (!targetElement) {
    throw new Error(`Element #${elementId} tidak ditemukan.`);
  }

  const canvas = await html2canvas(targetElement, {
    useCORS: true,
    allowTaint: true,
    scale: 2, // High resolution
    backgroundColor: '#0f172a',
    logging: false,
    onclone: (clonedDoc, clonedTarget) => {
      sanitizeDocForCanvas(clonedDoc, targetElement, clonedTarget);
    },
  });

  const imgData = canvas.toDataURL('image/jpeg', 0.95);
  const link = document.createElement('a');
  link.href = imgData;
  link.download = fileName.endsWith('.jpg') ? fileName : `${fileName}.jpg`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Generates and downloads a clean, professional PDF report for Land Measurement
 */
export async function generatePDFReport(
  project: LandProject,
  result: MeasurementResult,
  mapElementId: string
): Promise<void> {
  const mapElement = document.getElementById(mapElementId);
  let mapImageUri = '';

  if (mapElement) {
    try {
      const mapCanvas = await html2canvas(mapElement, {
        useCORS: true,
        allowTaint: true,
        scale: 2,
        logging: false,
        onclone: (clonedDoc, clonedTarget) => {
          sanitizeDocForCanvas(clonedDoc, mapElement, clonedTarget);
        },
      });
      mapImageUri = mapCanvas.toDataURL('image/png');
    } catch (err) {
      console.warn('Gagal mengambil screenshot peta untuk PDF:', err);
    }
  }

  // Create jsPDF instance (A4 portrait)
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210 mm
  const margin = 15;
  const contentWidth = pageWidth - margin * 2; // 180 mm
  let yPos = 15;

  // Header Banner
  doc.setFillColor(15, 23, 42); // Dark slate (#0f172a)
  doc.rect(0, 0, pageWidth, 28, 'F');

  // Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('LAPORAN HASIL PENGUKURAN LAHAN', margin, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(52, 211, 153); // Emerald accent
  doc.text('Aplikasi Ukur Lahan PWA • Data Satelit Google Earth', margin, 21);

  // Date on top right
  doc.setTextColor(203, 213, 225);
  doc.setFontSize(9);
  doc.text(`Tanggal: ${project.date || new Date().toLocaleDateString('id-ID')}`, pageWidth - margin, 18, {
    align: 'right',
  });

  yPos = 36;

  // Project Info Box
  doc.setFillColor(248, 250, 252); // Soft light grey
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, yPos, contentWidth, 28, 3, 3, 'FD');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('INFORMASI PROYEK LAHAN', margin + 5, yPos + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(51, 65, 85);

  doc.text(`Nama Lahan / Proyek : ${project.title || 'Tanpa Nama'}`, margin + 5, yPos + 14);
  doc.text(`Pemilik / Pengelola    : ${project.ownerName || '-'}`, margin + 5, yPos + 20);

  doc.text(`Lokasi / Alamat : ${project.locationAddress || 'Lokasi tidak ditentukan'}`, margin + 95, yPos + 14);
  doc.text(`Catatan Lapangan: ${project.notes || '-'}`, margin + 95, yPos + 20);

  yPos += 34;

  // Results Highlight Grid (4 Cards)
  const cardWidth = (contentWidth - 9) / 4;
  const cardHeight = 20;

  // Card 1: Luas Utama
  doc.setFillColor(236, 253, 245); // Emerald light
  doc.setDrawColor(16, 185, 129);
  doc.roundedRect(margin, yPos, cardWidth, cardHeight, 2, 2, 'FD');
  doc.setTextColor(4, 120, 87);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.text('LUAS UTAMA', margin + 4, yPos + 6);
  doc.setFontSize(11);
  doc.text(result.formattedArea.m2, margin + 4, yPos + 14);

  // Card 2: Luas Hektar
  doc.setFillColor(240, 253, 250);
  doc.setDrawColor(20, 184, 166);
  doc.roundedRect(margin + cardWidth + 3, yPos, cardWidth, cardHeight, 2, 2, 'FD');
  doc.setTextColor(15, 118, 110);
  doc.setFontSize(8);
  doc.text('HEKTAR (HA)', margin + cardWidth + 7, yPos + 6);
  doc.setFontSize(11);
  doc.text(result.formattedArea.ha, margin + cardWidth + 7, yPos + 14);

  // Card 3: Rante / Are
  doc.setFillColor(254, 243, 199); // Amber light
  doc.setDrawColor(245, 158, 11);
  doc.roundedRect(margin + (cardWidth + 3) * 2, yPos, cardWidth, cardHeight, 2, 2, 'FD');
  doc.setTextColor(180, 83, 9);
  doc.setFontSize(8);
  doc.text('RANTE / ARE', margin + (cardWidth + 3) * 2 + 4, yPos + 6);
  doc.setFontSize(10);
  doc.text(`${result.formattedArea.rante} / ${result.formattedArea.are}`, margin + (cardWidth + 3) * 2 + 4, yPos + 14);

  // Card 4: Keliling / Jarak
  doc.setFillColor(239, 246, 255); // Blue light
  doc.setDrawColor(59, 130, 246);
  doc.roundedRect(margin + (cardWidth + 3) * 3, yPos, cardWidth, cardHeight, 2, 2, 'FD');
  doc.setTextColor(29, 78, 216);
  doc.setFontSize(8);
  doc.text('KELILING (JARAK)', margin + (cardWidth + 3) * 3 + 4, yPos + 6);
  doc.setFontSize(11);
  doc.text(result.formattedPerimeter.m, margin + (cardWidth + 3) * 3 + 4, yPos + 14);

  yPos += 26;

  // Map Image Section
  if (mapImageUri) {
    doc.setFillColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('PETA LOKASI & TITIK BATAS', margin, yPos);
    yPos += 4;

    const mapImgHeight = 80;
    doc.addImage(mapImageUri, 'PNG', margin, yPos, contentWidth, mapImgHeight);
    doc.setDrawColor(203, 213, 225);
    doc.rect(margin, yPos, contentWidth, mapImgHeight);
    yPos += mapImgHeight + 8;
  }

  // Coordinates Table
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(`DAFTAR KOORDINAT TITIK BATAS (${project.points.length} TITIK)`, margin, yPos);
  yPos += 5;

  // Table Headers
  const colWidths = [15, 45, 45, 45, 30]; // No, Lat, Lng, DMS, Jarak Segmen
  doc.setFillColor(30, 41, 59); // Dark table header
  doc.rect(margin, yPos, contentWidth, 7, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');

  doc.text('No.', margin + 3, yPos + 4.5);
  doc.text('Latitude (Desimal)', margin + 18, yPos + 4.5);
  doc.text('Longitude (Desimal)', margin + 63, yPos + 4.5);
  doc.text('Koordinat DMS', margin + 108, yPos + 4.5);
  doc.text('Jarak Segmen', margin + 153, yPos + 4.5);

  yPos += 7;

  // Table Rows
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);

  project.points.forEach((pt, idx) => {
    // Page overflow check
    if (yPos > 270) {
      doc.addPage();
      yPos = 20;

      // Repeat Table Header on new page
      doc.setFillColor(30, 41, 59);
      doc.rect(margin, yPos, contentWidth, 7, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.text('No.', margin + 3, yPos + 4.5);
      doc.text('Latitude', margin + 18, yPos + 4.5);
      doc.text('Longitude', margin + 63, yPos + 4.5);
      doc.text('Koordinat DMS', margin + 108, yPos + 4.5);
      doc.text('Jarak Segmen', margin + 153, yPos + 4.5);
      yPos += 7;
      doc.setFont('helvetica', 'normal');
    }

    const isEven = idx % 2 === 0;
    doc.setFillColor(isEven ? 255 : 248, isEven ? 255 : 250, isEven ? 255 : 252);
    doc.rect(margin, yPos, contentWidth, 6, 'F');

    const seg = result.segments.find((s) => s.fromIndex === idx);
    const segDistStr = seg ? `${seg.distanceMeters.toFixed(2)} m` : '-';
    const dmsStr = `${toDMS(pt.lat, true)}, ${toDMS(pt.lng, false)}`;

    doc.setTextColor(15, 23, 42);
    doc.text(`T-${idx + 1}`, margin + 3, yPos + 4);
    doc.text(pt.lat.toFixed(7), margin + 18, yPos + 4);
    doc.text(pt.lng.toFixed(7), margin + 63, yPos + 4);
    doc.text(dmsStr, margin + 108, yPos + 4);
    doc.text(segDistStr, margin + 153, yPos + 4);

    doc.setDrawColor(241, 245, 249);
    doc.line(margin, yPos + 6, margin + contentWidth, yPos + 6);

    yPos += 6;
  });

  yPos += 10;

  // Signature / Stamp section
  if (yPos <= 245) {
    const sigY = yPos + 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);

    doc.text('Pengukur / Surveyor Lapangan', margin + 10, sigY);
    doc.line(margin + 10, sigY + 22, margin + 60, sigY + 22);
    doc.text('( ............................................. )', margin + 10, sigY + 26);

    doc.text('Pemilik / Saksi Batas Lahan', pageWidth - margin - 60, sigY);
    doc.line(pageWidth - margin - 60, sigY + 22, pageWidth - margin - 10, sigY + 22);
    doc.text('( ............................................. )', pageWidth - margin - 60, sigY + 26);
  }

  // Footer on bottom of all pages
  const totalPages = doc.internal.pages.length - 1;
  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    doc.setPage(pageNum);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Dicetak melalui Aplikasi Ukur Lahan PWA • ${new Date().toLocaleString('id-ID')}`,
      margin,
      288
    );
    doc.text(`Halaman ${pageNum} dari ${totalPages}`, pageWidth - margin, 288, { align: 'right' });
  }

  const safeFileName = (project.title || 'Ukur-Lahan-Report')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .concat('.pdf');

  doc.save(safeFileName);
}
