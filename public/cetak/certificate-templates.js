// Certificate Templates for PONPES IC AT TAUHID
// Using jsPDF for PDF generation

if (!window.CertificateGenerator) {
  window.CertificateGenerator = class CertificateGenerator {
    constructor() {
        this.pageWidth = 297; // A4 landscape width in mm
        this.pageHeight = 210; // A4 landscape height in mm
        this.templateManager = new TemplateManager();
        this.templatesLoaded = false;

        // Centralized Configuration for Signatures
        // Can be overridden from external script via window.CertificateConfig
        this.config = {
            mudir: {
                name: window.CertificateConfig?.mudir?.name || 'Ustadz Ali Agustian Bahri, S.Pt., Lc.',
                title: window.CertificateConfig?.mudir?.title || 'Mudir Ma\'had'
            },
            kepsek: {
                'SDITA': {
                    name: window.CertificateConfig?.kepsek?.SDITA?.name || 'Subrian Muji Putra, S.Pd',
                    title: window.CertificateConfig?.kepsek?.SDITA?.title || 'Kepala SDITA'
                },
                'SMPITA': {
                    name: window.CertificateConfig?.kepsek?.SMPITA?.name || 'Meditoma, S.Pd',
                    title: window.CertificateConfig?.kepsek?.SMPITA?.title || 'Kepala SMPITA'
                },
                'SMAITA': {
                    name: window.CertificateConfig?.kepsek?.SMAITA?.name || 'Delly Arhadath, S.Pd',
                    title: window.CertificateConfig?.kepsek?.SMAITA?.title || 'Kepala SMAITA'
                },
                'MTA': {
                    name: window.CertificateConfig?.kepsek?.MTA?.name || 'Azali',
                    title: window.CertificateConfig?.kepsek?.MTA?.title || 'Kepala MTA'
                }
            }
        };

        // Path prefix for logos - dynamic detection based on URL route
        const path = (typeof window !== 'undefined' && window.location?.pathname) ? window.location.pathname.toLowerCase() : '';
        this.logoPrefix = (path.includes('ijazah') && !path.includes('public/cetak')) ? 'logo/' : '/cetak/logo/';
    }

    // Helper: Preload and convert image URL to base64 Data URI for jsPDF
    async getImageBase64(url) {
        if (!url) return null;
        if (this._imageBase64Cache && this._imageBase64Cache[url]) {
            return this._imageBase64Cache[url];
        }
        if (!this._imageBase64Cache) this._imageBase64Cache = {};

        return new Promise((resolve) => {
            const img = new Image();
            img.crossOrigin = 'Anonymous';
            img.onload = () => {
                try {
                    const canvas = document.createElement('canvas');
                    canvas.width = img.naturalWidth || img.width;
                    canvas.height = img.naturalHeight || img.height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(img, 0, 0);
                    const dataURL = canvas.toDataURL('image/png');
                    this._imageBase64Cache[url] = dataURL;
                    resolve(dataURL);
                } catch (e) {
                    console.warn('Canvas toDataURL failed for image:', url, e);
                    resolve(url);
                }
            };
            img.onerror = () => {
                console.warn('Failed to load image element:', url);
                resolve(null);
            };
            img.src = url;
        });
    }

    // Helper: Format hafalan number - smart decimal display
    // Jika angka 0 di belakang koma, tampilkan bulat (2 Juz)
    // Jika angka selain 0 di belakang koma, tampilkan 1 desimal (2.5 Juz)
    formatHafalan(value) {
        // Convert to number if it's a string
        const numValue = typeof value === 'string' ? parseFloat(value) : value;

        // Debug log
        console.log('🔍 formatHafalan input:', { original: value, converted: numValue, type: typeof numValue });

        if (typeof numValue !== 'number' || isNaN(numValue)) {
            console.warn('⚠️ formatHafalan: Invalid number', value);
            return value; // Return as-is if not a valid number
        }

        // Check if decimal part is 0
        if (numValue % 1 === 0) {
            const result = numValue.toString(); // Return as integer (2, 5, 10)
            console.log('✅ formatHafalan output (integer):', result);
            return result;
        } else {
            const result = numValue.toFixed(1); // Return with 1 decimal (2.5, 5.3)
            console.log('✅ formatHafalan output (decimal):', result);
            return result;
        }
    }

    // Helper: Normalize certificate type from database
    normalizeType(type) {
        if (!type) return 'kenaikan_juz';

        const lowerType = type.toString().toLowerCase();

        // Check specific types first to avoid misrouting
        if (lowerType === 'prestasi_custom') return 'prestasi_custom';
        if (lowerType === 'prestasi_per_halaqah') return 'prestasi_per_halaqah';
        if (lowerType.includes('marhalah') || lowerType.includes('juz pilihan')) return 'marhalah';

        if (lowerType.includes('ijazah') || lowerType.includes('ijazah_tahfizh')) return 'ijazah_tahfizh';
        if (lowerType.includes('kenaikan juz') || lowerType.includes('kenaikan_juz')) return 'kenaikan_juz';
        if (lowerType.includes('pekanan')) return 'pekanan';
        if (lowerType.includes('tengah semester') || lowerType.includes('pts') || lowerType.includes('tengah_semester')) return 'tengah_semester';
        if (lowerType.includes('akhir semester') || lowerType.includes('pas') || lowerType.includes('akhir_semester')) return 'akhir_semester';
        if (lowerType.includes('akhir program') || lowerType.includes('ujian_akhir') || lowerType.includes('ujian akhir')) return 'ujian_akhir';

        // Check general 'prestasi' last
        if (lowerType.includes('prestasi')) return 'prestasi';

        return lowerType.replace(/\s+/g, '_'); // Default fallback
    }

    // Generate certificate based on type
    async generateCertificate(certData) {
        // Normalize type before processing
        certData.type = this.normalizeType(certData.type);
        console.log('🔄 Normalized certificate type:', certData.type);

        // Load templates if not loaded
        if (!this.templatesLoaded) {
            console.log('📥 Loading templates...');
            // Check if TemplateManager already has templates (if shared)
            if (Object.keys(this.templateManager.templates).length === 0) {
                await this.templateManager.loadTemplates();
            }
            this.templatesLoaded = true;
            console.log('✅ Templates loaded:', Object.keys(this.templateManager.templates));
        }

        // Get selected template — prioritize certData.template (passed from React), then DOM fallback
        const templateName = certData.template
            || document.getElementById('templateSelectJuara')?.value
            || document.getElementById('templateSelect')?.value
            || 'classic-blue';
        const template = this.templateManager.setCurrentTemplate(templateName);
        console.log('🎨 Using template:', templateName, template);

        const { jsPDF } = window.jspdf;

        // Ijazah Tahfizh dicetak Portrait A4; sertifikat lain Landscape
        let doc;
        if (certData.type === 'ijazah_tahfizh') {
            doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            this.pageWidth  = 210;
            this.pageHeight = 297;
        } else {
            doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
            this.pageWidth  = 297;
            this.pageHeight = 210;
        }

        switch (certData.type) {
            case 'ijazah_tahfizh':
                await this.generateIjazahTahfizhCertificate(doc, certData);
                break;
            case 'pekanan':
            case 'kenaikan_juz':
            case 'tengah_semester':
            case 'akhir_semester':
            case 'marhalah':
                await this.generateKenaikanJuzCertificate(doc, certData);
                break;
            case 'ujian_akhir':
                await this.generateUjianAkhirCertificate(doc, certData);
                break;
            case 'prestasi':
                await this.generatePrestasiCertificate(doc, certData);
                break;
            case 'prestasi_per_halaqah':
                await this.generatePrestasiPerHalaqahCertificate(doc, certData);
                break;
            case 'prestasi_custom':
                await this.generateCustomPrestasiCertificate(doc, certData);
                break;
        }

        // Save PDF
        const filename = this.generateFilename(certData);
        doc.save(filename);
    }

    // Generate multiple certificates into a single PDF
    async generateMultipleCertificates(certificatesData, filename = 'Sertifikat_Masal.pdf') {
        // Load templates if not loaded
        if (!this.templatesLoaded) {
            if (Object.keys(this.templateManager.templates).length === 0) {
                await this.templateManager.loadTemplates();
            }
            this.templatesLoaded = true;
        }

        // Get selected template — prioritize certData.template from first cert, then DOM fallback
        const templateName = (certificatesData[0]?.template)
            || document.getElementById('templateSelectJuara')?.value
            || document.getElementById('templateSelect')?.value
            || 'classic-blue';
        this.templateManager.setCurrentTemplate(templateName);

        const { jsPDF } = window.jspdf;

        // Cek apakah semua sertifikat bertipe ijazah (portrait) atau campuran/landscape
        const allIjazah = certificatesData.every(c => this.normalizeType(c.type) === 'ijazah_tahfizh');
        const doc = allIjazah
            ? new jsPDF({ orientation: 'portrait',  unit: 'mm', format: 'a4' })
            : new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

        if (allIjazah) { this.pageWidth = 210; this.pageHeight = 297; }
        else           { this.pageWidth = 297; this.pageHeight = 210; }

        for (let i = 0; i < certificatesData.length; i++) {
            const certData = certificatesData[i];

            // Normalize type
            certData.type = this.normalizeType(certData.type);

            // Reset template per cert in case batch has mixed templates
            if (certData.template) {
                this.templateManager.setCurrentTemplate(certData.template);
            }

            // Add new page if not the first one
            // Catatan: generateIjazahTahfizhCertificate sudah memanggil addPage() untuk halaman 2 (daftar nilai)
            if (i > 0) {
                doc.addPage();
            }

            console.log(`📄 Generating page ${i + 1}/${certificatesData.length} for:`, certData.studentName);

            switch (certData.type) {
                case 'ijazah_tahfizh':
                    await this.generateIjazahTahfizhCertificate(doc, certData);
                    break;
                case 'pekanan':
                case 'kenaikan_juz':
                case 'tengah_semester':
                case 'akhir_semester':
                case 'marhalah':
                    await this.generateKenaikanJuzCertificate(doc, certData);
                    break;
                case 'ujian_akhir':
                    await this.generateUjianAkhirCertificate(doc, certData);
                    break;
                case 'prestasi':
                    await this.generatePrestasiCertificate(doc, certData);
                    break;
                case 'prestasi_per_halaqah':
                    await this.generatePrestasiPerHalaqahCertificate(doc, certData);
                    break;
                case 'prestasi_custom':
                    await this.generateCustomPrestasiCertificate(doc, certData);
                    break;
            }
        }

        // Save PDF
        doc.save(filename);
    }

    // Draw border and ornaments using template
    drawBorder(doc) {
        // Apply template styling
        this.templateManager.applyTemplate(doc, null, this.pageWidth, this.pageHeight);
    }

    // Draw header
    async drawHeader(doc, title, lembaga = null, useKOP = false) {
        if (useKOP) {
            // KOP Lengkap untuk Ujian Akhir
            const leftLogoX = 30;
            const rightLogoX = this.pageWidth - 50;
            const logoY = 17; // Naik dari 20 ke 17
            const logoSize = 20;

            // Left Logo (ICT) - Hidden for SDITA
            if (lembaga !== 'SDITA') {
                try {
                    const ictLogoPath = this.logoPrefix + 'logo_ict.png';
                    const ictBase64 = await this.getImageBase64(ictLogoPath);
                    if (ictBase64) {
                        doc.addImage(ictBase64, 'PNG', leftLogoX, logoY, logoSize, logoSize);
                    }
                } catch (error) {
                    console.warn('Could not load ICT logo', error);
                }
            }

            // Right Logo (Lembaga)
            if (lembaga) {
                try {
                    const lembagaLogoPath = this.getLogoPath(lembaga);
                    const logoFormat = this.getLogoFormat(lembaga);
                    const lemBase64 = await this.getImageBase64(lembagaLogoPath);
                    if (lemBase64) {
                        doc.addImage(lemBase64, logoFormat, rightLogoX, logoY, logoSize, logoSize);
                    }
                } catch (error) {
                    console.warn('Could not load lembaga logo:', lembaga, error);
                }
            }

            // KOP Text
            let yPos = 22;

            // Pondok Pesantren
            doc.setFontSize(11);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(40, 40, 40);
            doc.text('PONDOK PESANTREN', this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 5;

            // Islamic Centre At-Tauhid
            doc.setFontSize(12);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(20, 20, 20);
            doc.text('ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG', this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 5;

            // Nama Lembaga
            const lembagaFullName = this.getLembagaFullName(lembaga);

            // If it's MTA or SMPITA/SMAITA with the new long format, we might want to adjust font size
            if (lembaga === 'MTA' || lembaga === 'SMPITA' || lembaga === 'SMAITA') {
                doc.setFontSize(11); // Slightly smaller for long names
            } else {
                doc.setFontSize(13);
            }

            doc.setFont('helvetica', 'bold');
            doc.setTextColor(0, 0, 0);
            doc.text(lembagaFullName, this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 5;

            // Alamat
            doc.setFontSize(8);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(60, 60, 60);
            doc.text('Jl. Gerunggang dalam RT 08 RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang Kota Pangkalpinang',
                this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 3;

            // Garis pemisah
            doc.setDrawColor(60, 60, 60);
            doc.setLineWidth(0.8);
            doc.line(25, yPos, this.pageWidth - 25, yPos);
            yPos += 1;
            doc.setLineWidth(0.3);
            doc.line(25, yPos, this.pageWidth - 25, yPos);
        } else {
            // Header Simple untuk ujian (Logo di x=25, teks di x=52 pas dengan margin kiri)
            if (lembaga) {
                try {
                    const logoPath = this.getLogoPath(lembaga);
                    const logoFormat = this.getLogoFormat(lembaga);
                    const lemBase64 = await this.getImageBase64(logoPath);
                    if (lemBase64) {
                        doc.addImage(lemBase64, logoFormat, 25, 18, 22, 22); // Pas margin kiri x=25
                    }
                } catch (error) {
                    console.warn('Could not load logo:', lembaga, error);
                }
            }

            const primaryColor = this.templateManager.getColor(null, 'primary');
            const rgb = this.hexToRgb(primaryColor);

            // Title Sertifikat - SERTIFIKAT PENGHARGAAN (Font Emas)
            doc.setFontSize(26);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(rgb.r, rgb.g, rgb.b);
            doc.text('SERTIFIKAT PENGHARGAAN', 52, 29);

            // Garis Aksen Emas di bawah Judul
            doc.setDrawColor(rgb.r, rgb.g, rgb.b);
            doc.setLineWidth(1.2);
            doc.line(52, 33, this.pageWidth - 25, 33);

            // Subtitle di bawah Garis Emas
            doc.setFontSize(11);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(50, 50, 50);
            doc.text(title, 52, 41);
            return;
        }
    }

    // Generate Kenaikan Juz Certificate (also used for Pekanan, Tengah Semester, Akhir Semester)
    async generateKenaikanJuzCertificate(doc, certData) {
        // Get lembaga - prioritize from certData.lembaga (from student record)
        let lembagaCode = certData.lembaga || certData.data?.lembaga || this.detectLembagaFromClass(certData.studentClass) || 'SMPITA';
        let lembagaShortName = lembagaCode;
        let signatureType;

        // Determine title based on type
        let headerTitle = `UJIAN KENAIKAN JUZ ${lembagaShortName} AT TAUHID PANGKALPINANG`;
        let mainText = `Sebagai penghargaan atas keberhasilan mengikuti Ujian Kenaikan Juz dan telah dinyatakan`;
        let achievementText = ''; // Additional achievement text for semester exams

        if (certData.type === 'pekanan') {
            headerTitle = 'UJIAN PEKANAN';
            mainText = `Telah berhasil menyelesaikan Ujian Pekanan Juz ${certData.juz} dalam Program Tahfidz`;
        } else if (certData.type === 'marhalah') {
            const mName = certData.marhalah || certData.examCategory || '';
            let mTitle = 'MARHALAH';
            const mLower = mName.toLowerCase();
            if (mLower.includes('marhalah i') && !mLower.includes('marhalah ii') && !mLower.includes('marhalah iii') && !mLower.includes('marhalah iv') && !mLower.includes('marhalah v') && !mLower.includes('marhalah vi')) mTitle = 'MARHALAH I';
            else if (mLower.includes('marhalah ii') && !mLower.includes('marhalah iii')) mTitle = 'MARHALAH II';
            else if (mLower.includes('marhalah iii')) mTitle = 'MARHALAH III';
            else if (mLower.includes('marhalah iv')) mTitle = 'MARHALAH IV';
            else if (mLower.includes('marhalah v') && !mLower.includes('marhalah vi')) mTitle = 'MARHALAH V';
            else if (mLower.includes('marhalah vi')) mTitle = 'MARHALAH VI';
            
            headerTitle = `UJIAN ${mTitle} ${lembagaShortName} AT TAUHID PANGKALPINANG`;
            mainText = `Sebagai penghargaan atas keberhasilan mengikuti Ujian ${mTitle} Juz ${certData.juz} dan telah dinyatakan`;
        } else if (certData.type === 'tengah_semester') {
            headerTitle = 'UJIAN TENGAH SEMESTER';

            // Format baru - 2 baris
            const currentYear = new Date().getFullYear();
            const nextYear = currentYear + 1;
            const tahunAjaran = `${currentYear}/${nextYear}`;
            const semesterText = certData.semester === '2' ? '2' : '1';
            const rankText = certData.rankInHalaqah || certData.rankOverall || 'xx';
            // Gunakan guru_halaqah (pembimbing), bukan examiner (penguji)
            // Try multiple sources: direct field, data object, or halaqah field
            console.log('🔍 DEBUG Tengah Semester certData:', {
                guru_halaqah: certData.guru_halaqah,
                data_guru_halaqah: certData.data?.guru_halaqah,
                data_student_guru_halaqah: certData.data?.student_guru_halaqah,
                halaqah: certData.halaqah,
                examiner: certData.examiner,
                studentName: certData.studentName
            });
            const guruName = certData.guru_halaqah ||
                certData.data?.guru_halaqah ||
                certData.data?.student_guru_halaqah ||
                certData.halaqah ||
                '[nama guru halaqah]';
            console.log('✅ Selected guruName for Tengah Semester:', guruName);

            mainText = `Sebagai penghargaan atas keberhasilan mengikuti Ujian Tahfizh Tengah semester ${semesterText} tahun ${tahunAjaran}`;
            achievementText = `berhasil Meraih Peringkat ${rankText} Halaqah ${guruName} Kelas ${certData.studentClass}`;
        } else if (certData.type === 'akhir_semester') {
            headerTitle = 'UJIAN AKHIR SEMESTER';

            // Format baru - 2 baris
            const currentYear = new Date().getFullYear();
            const nextYear = currentYear + 1;
            const tahunAjaran = `${currentYear}/${nextYear}`;
            const semesterText = certData.semester === '2' ? '2' : '1';
            const rankText = certData.rankInHalaqah || certData.rankOverall || 'xx';
            // Gunakan guru_halaqah (pembimbing), bukan examiner (penguji)
            // Try multiple sources: direct field, data object, or halaqah field
            console.log('🔍 DEBUG Akhir Semester certData:', {
                guru_halaqah: certData.guru_halaqah,
                data_guru_halaqah: certData.data?.guru_halaqah,
                data_student_guru_halaqah: certData.data?.student_guru_halaqah,
                halaqah: certData.halaqah,
                examiner: certData.examiner,
                studentName: certData.studentName
            });
            const guruName = certData.guru_halaqah ||
                certData.data?.guru_halaqah ||
                certData.data?.student_guru_halaqah ||
                certData.halaqah ||
                '[nama guru halaqah]';
            console.log('✅ Selected guruName for Akhir Semester:', guruName);

            mainText = `Sebagai penghargaan atas keberhasilan mengikuti Ujian Tahfizh Akhir semester ${semesterText} tahun ${tahunAjaran}`;
            achievementText = `berhasil Meraih Peringkat ${rankText} Halaqah ${guruName} Kelas ${certData.studentClass}`;
        }

        this.drawBorder(doc);

        // === WATERMARK untuk sertifikat semester ===
        if (certData.type === 'akhir_semester' || certData.type === 'tengah_semester') {
            try {
                // Save state before opacity change
                doc.saveGraphicsState();

                // Set opacity untuk watermark (transparan) - FIXED: Safety check for GState
                if (typeof doc.GState === 'function') {
                    doc.setGState(new doc.GState({ opacity: 0.1 }));
                }

                // Logo di tengah halaman
                const watermarkSize = 80; // Ukuran besar untuk watermark
                const watermarkX = (this.pageWidth - watermarkSize) / 2;
                const watermarkY = (this.pageHeight - watermarkSize) / 2;

                // Pilih logo berdasarkan lembaga
                if (lembagaCode === 'SDITA') {
                    // Watermark logo SDITA untuk SDITA
                    const logoPath = this.getLogoPath('SDITA');
                    const logoFormat = this.getLogoFormat('SDITA');
                    const lemBase64 = await this.getImageBase64(logoPath);
                    if (lemBase64) {
                        doc.addImage(lemBase64, logoFormat, watermarkX, watermarkY, watermarkSize, watermarkSize);
                    }
                } else {
                    // Watermark logo ICT untuk SMPITA, SMAITA, MTA - FIXED: Correct filename ikon-ict.png
                    const ictLogoPath = this.logoPrefix + 'logo_ict.png';
                    const ictBase64 = await this.getImageBase64(ictLogoPath);
                    if (ictBase64) {
                        doc.addImage(ictBase64, 'PNG', watermarkX, watermarkY, watermarkSize, watermarkSize);
                    }
                }

                // Restore state (resets opacity)
                doc.restoreGraphicsState();
            } catch (error) {
                console.warn('Could not add watermark:', error);
                // Attempt to restore state even on error if it was saved
                try { doc.restoreGraphicsState(); } catch (e) { }
            }
        }

        // Use lembagaCode from above (already determined from database or class)
        // Deklarasi yPos di luar blok agar bisa diakses di seluruh fungsi
        let yPos;

        // Untuk format baru semester, gunakan header kosong dan tambahkan subtitle manual
        if (certData.type === 'akhir_semester' || certData.type === 'tengah_semester') {
            await this.drawHeader(doc, '', lembagaCode);

            yPos = 71; // Kembalikan ke 71

            // Subtitle - UJIAN TAHFIZH TENGAH/AKHIR SEMESTER (sesuai lembaga)
            const examCategoryText = certData.type === 'tengah_semester' ? 'TENGAH' : 'AKHIR';
            const lembagaName = lembagaCode === 'SDITA' ? 'SDITA' :
                lembagaCode === 'SMPITA' ? 'SMPITA' :
                    lembagaCode === 'SMAITA' ? 'SMAITA' : 'MTA';

            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(0, 0, 0);
            doc.text(`UJIAN TAHFIZH ${examCategoryText} SEMESTER ${lembagaName} AT TAUHID PANGKALPINANG`, this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 6;

            // Nomor Sertifikat - Generate otomatis
            const semester = certData.semester || '1';
            const certNumber = certData.certNumber || this.generateCertNumber(certData);
            const certNumberText = `Nomor: IC-AT/S${semester}/SRT/${certNumber}`;

            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(0, 0, 0);
            doc.text(certNumberText, this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 12;

            // "Diberikan kepada:" untuk format per halaqah
            doc.setFontSize(11);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(0, 0, 0);
            doc.text('Diberikan kepada:', this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 10;
        } else {
            await this.drawHeader(doc, headerTitle, lembagaCode);
            yPos = 55;

            // "Diberikan kepada:" untuk format biasa
            doc.setFontSize(11);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(60, 60, 60);
            doc.text('Diberikan kepada:', this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 10;
        }

        // Student name - ukuran berbeda untuk format semester baru
        if (certData.type === 'akhir_semester' || certData.type === 'tengah_semester') {
            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(0, 0, 0);
            doc.text(certData.studentName, this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 12;
        } else {
            doc.setFontSize(22);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(0, 0, 0);
            doc.text(certData.studentName, this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 12;
        }

        // Main text - cek apakah ini format baru semester
        if (certData.type === 'akhir_semester' || certData.type === 'tengah_semester') {
            // Format baru - 2 baris
            doc.setFontSize(11);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(0, 0, 0);

            // Baris 1: Teks penghargaan
            doc.text(mainText, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 250 });
            yPos += 7;

            // Baris 2: Achievement text (peringkat, halaqah, kelas)
            if (achievementText) {
                doc.text(achievementText, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 250 });
                yPos += 3; // Dikurangi dari 6 ke 3 (naik 3pt lagi, total 7pt)
            } else {
                yPos += 3; // Dikurangi dari 6 ke 3 (naik 3pt lagi, total 7pt)
            }

            // Tabel 3 Kolom: Nilai, Predikat, Total Hafalan

            // Desain Bar Informasi yang lebih elegan (2 baris)
            const tableY = yPos + 5;
            const tableWidth = 190;
            const tableX = (this.pageWidth - tableWidth) / 2;
            const cellHeight = 15;
            const cellWidth = tableWidth / 3;

            // Background halus untuk area tabel
            doc.setFillColor(248, 249, 250);
            doc.rect(tableX, tableY, tableWidth, cellHeight, 'F');

            // Garis dekoratif (primary color) di atas dan bawah
            const primaryColor = this.templateManager.getColor(null, 'primary');
            const rgb = this.hexToRgb(primaryColor);
            doc.setDrawColor(rgb.r, rgb.g, rgb.b);
            doc.setLineWidth(0.8);
            doc.line(tableX, tableY, tableX + tableWidth, tableY);
            doc.line(tableX, tableY + cellHeight, tableX + tableWidth, tableY + cellHeight);

            // Header Labels (Abu-abu, Kecil)
            doc.setFontSize(9);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(100, 100, 100);
            doc.text('NILAI', tableX + cellWidth / 2, tableY + 5, { align: 'center' });
            doc.text('PREDIKAT', tableX + cellWidth + cellWidth / 2, tableY + 5, { align: 'center' });
            doc.text('TOTAL HAFALAN', tableX + cellWidth * 2 + cellWidth / 2, tableY + 5, { align: 'center' });

            // Nilai / Values (Hitam, Bold, Lebih Besar)
            const predikatValue = certData.score ? this.getPredikat(certData.score) : 'xx';
            const totalHafalanRaw = certData.data?.students?.jumlah_hafalan ?? certData.data?.jumlah_hafalan ?? certData.totalHafalan ?? (certData.hafalanInfo ? certData.hafalanInfo.totalJuz : 'xx');
            const totalHafalan = this.formatHafalan(totalHafalanRaw);

            doc.setFontSize(13);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(0, 0, 0);
            doc.text(certData.score ? certData.score.toString() : 'xx', tableX + cellWidth / 2, tableY + 11, { align: 'center' });
            doc.text(predikatValue, tableX + cellWidth + cellWidth / 2, tableY + 11, { align: 'center' });
            doc.text(`${totalHafalan} Juz`, tableX + cellWidth * 2 + cellWidth / 2, tableY + 11, { align: 'center' });

            // Garis pemisah antar kolom (halus)
            doc.setDrawColor(200, 200, 200);
            doc.setLineWidth(0.2);
            doc.line(tableX + cellWidth, tableY + 2, tableX + cellWidth, tableY + cellHeight - 2);
            doc.line(tableX + cellWidth * 2, tableY + 2, tableX + cellWidth * 2, tableY + cellHeight - 2);

            yPos += cellHeight + 12; // Beri jarak lebih ke teks motivasi

        } else {
            // Format lama untuk sertifikat biasa
            doc.setFontSize(12);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(60, 60, 60);

            doc.text(mainText, this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 8;

            // Add achievement text if exists (for semester exams)
            if (achievementText) {
                const primaryColor = this.templateManager.getColor(null, 'primary');
                const rgb = this.hexToRgb(primaryColor);
                doc.setFontSize(11);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(rgb.r, rgb.g, rgb.b);
                doc.text(achievementText, this.pageWidth / 2, yPos, { align: 'center' });
                yPos += 8;

                doc.setFontSize(12);
                doc.setFont('helvetica', 'normal');
                doc.setTextColor(60, 60, 60);
            }

            // Status LULUS / NAIK JUZ (besar dan bold)
            doc.setFontSize(16);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(0, 0, 0);
            doc.text('LULUS / NAIK JUZ', this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 12;

            // Details - format baru: "Pada: Juz XX dengan capaian penilaian: xx. Predikat: xx"
            const predikat = this.getPredikat(certData.score);
            doc.setFontSize(11);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(60, 60, 60);

            const detailText = `Juz ${certData.juz} dengan perolehan nilai: ${certData.score} (${predikat})`;
            doc.text(detailText, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 240 });
            yPos += 8;
        }

        // Total Hafalan Info - untuk format lama saja (bukan semester)
        // Gunakan jumlah_hafalan dari data siswa, bukan dari hafalanInfo
        const totalHafalanFromStudent = certData.data?.jumlah_hafalan;
        if ((certData.type !== 'akhir_semester' && certData.type !== 'tengah_semester') && totalHafalanFromStudent > 0) {
            const primaryColor = this.templateManager.getColor(null, 'primary');
            const rgb = this.hexToRgb(primaryColor);

            // Format smart: 2 Juz atau 2.5 Juz
            const totalHafalanFormatted = this.formatHafalan(totalHafalanFromStudent);

            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(rgb.r, rgb.g, rgb.b);
            doc.text(`Total Hafalan: ${totalHafalanFormatted} Juz`, this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 8; // Spacing sebelum teks motivasi
        } else {
            yPos -= 3; // Naik 3pt lagi (total 7pt dari awal)
        }

        // Motivational text - berbeda untuk format semester baru
        if (certData.type === 'akhir_semester' || certData.type === 'tengah_semester') {
            yPos += 1; // Turun 1pt (naik 2pt dari sebelumnya)
            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(0, 0, 0);
            const motivText = 'Semoga pencapaian ini menjadi motivasi untuk terus berprestasi dan meningkatkan kualitas Hafalan';
            doc.text(motivText, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 240 });
            yPos += 8; // Konsisten 8mm

            doc.text('dan semangat menjaga hafalan. Bertaqwalah kepada Allah Ta\'ala dimanapun berada', this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 8; // Konsisten 8mm

            doc.text('baik saat dikeramaian maupun saat seorang diri.', this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 14; // Jarak ke footer
        } else {
            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(60, 60, 60);
            const motivText = 'Semoga pencapaian ini menjadi motivasi untuk terus berprestasi dan meningkatkan kualitas Hafalan';
            doc.text(motivText, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 240 });
            yPos += 8; // Konsisten 8mm

            // Additional motivational text
            doc.setFontSize(10);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(60, 60, 60);
            const additionalText = 'Bertaqwalah kepada Allah Ta\'ala dimanapun berada baik saat dikeramaian maupun saat seorang diri.';
            doc.text(additionalText, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 240 });
            yPos += 14; // Jarak ke footer
        }

        // Footer - Tentukan jenis tanda tangan berdasarkan type
        // kenaikan_juz: guru halaqah + kepala sekolah
        // tengah_semester, akhir_semester: guru halaqah + kepala sekolah (format baru)
        // pekanan: hanya kepala sekolah
        // ujian_akhir: mudir + kepala sekolah
        if (certData.type === 'kenaikan_juz') {
            signatureType = 'guru_kepsek';
        } else if (certData.type === 'akhir_semester' || certData.type === 'tengah_semester') {
            signatureType = 'guru_kepsek';
        } else if (certData.type === 'pekanan') {
            signatureType = 'kepsek_only';
        } else {
            signatureType = 'full'; // ujian_akhir
        }

        // Determine lembaga for signature
        const lembagaForSig = certData.lembaga || certData.data?.lembaga || this.detectLembagaFromClass(certData.studentClass) || 'SMPITA';

        // Footer tanpa keterangan nomor
        // Untuk sertifikat dengan guru_kepsek, gunakan guru_halaqah bukan examiner
        const footerName = (signatureType === 'guru_kepsek')
            ? (certData.guru_halaqah ||
                certData.data?.guru_halaqah ||
                certData.data?.student_guru_halaqah ||
                certData.halaqah ||
                certData.examiner)
            : certData.examiner;
        this.drawFooter(doc, certData.date, footerName, certData.studentClass, signatureType, false, lembagaForSig);
    }

    // Generate Ujian Akhir Certificate (New Design - Elegant)
    // REDESIGN - Exact match with sample image
    async generateUjianAkhirCertificate(doc, certData) {
        // Draw border with circles at corners
        this.drawBorder(doc);

        // Get lembaga - prioritize from certData.lembaga
        const lembagaCode = certData.lembaga || certData.data?.lembaga || this.detectLembagaFromClass(certData.studentClass) || 'SMPITA';

        // === HEADER SECTION (KOP) ===
        // Turun 20pt, naik 7pt, naik 5pt = net turun 8pt
        const kopOffset = 8;

        // "Sertifikat" text on the left - use template color
        const primaryColor = this.templateManager.getColor(null, 'primary');
        const rgb = this.hexToRgb(primaryColor);

        doc.setFontSize(56);
        doc.setFont('times', 'bold');
        doc.setTextColor(rgb.r, rgb.g, rgb.b);
        doc.text('Sertifikat', 30, 38 + kopOffset);

        // Horizontal line under "Sertifikat" (full width) - use template color
        doc.setDrawColor(rgb.r, rgb.g, rgb.b);
        doc.setLineWidth(1);
        doc.line(30, 43 + kopOffset, this.pageWidth - 30, 43 + kopOffset);

        // Logo setup - sejajar horizontal
        const logoY = 25 - 5 + kopOffset - 1; // Net naik 1pt
        const logoSize = 22;
        const logoSpacing = 4; // jarak antar logo

        // Logo ICT (top right) - sejajar horizontal dengan logo lembaga
        // Hidden for SDITA
        if (lembagaCode !== 'SDITA') {
            try {
                const ictLogoPath = this.logoPrefix + 'logo_ict.png';
                const ictBase64 = await this.getImageBase64(ictLogoPath);
                if (ictBase64) {
                    doc.addImage(ictBase64, 'PNG', this.pageWidth - 30 - logoSize - logoSize - logoSpacing, logoY, logoSize, logoSize);
                }
            } catch (error) {
                console.warn('Could not load ICT logo');
            }
        }

        // Logo Lembaga (sebelah kanan ICT, sejajar horizontal)
        if (lembagaCode) {
            try {
                const lembagaLogoPath = this.getLogoPath(lembagaCode);
                const logoFormat = this.getLogoFormat(lembagaCode);
                doc.addImage(lembagaLogoPath, logoFormat, this.pageWidth - 30 - logoSize, logoY, logoSize, logoSize);
            } catch (error) {
                console.warn('Could not load lembaga logo:', lembagaCode, error);
            }
        }

        // "UJIAN AKHIR PROGRAM TAHFIDZ" dengan nama lembaga lengkap
        const lembagaFullName = this.getLembagaFullName(lembagaCode);

        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0); // Hitam pekat dari 130
        doc.text(lembagaFullName, 30, 43 + kopOffset + 8 - 2);

        // === WATERMARK ===
        // Nonaktifkan watermark sementara untuk memastikan teks tidak transparan
        /*
        if (lembagaCode !== 'SDITA') {
            try {
                if (typeof doc.GState === 'function') {
                    doc.setGState(new doc.GState({ opacity: 0.1 }));
                }

                const watermarkSize = 80;
                const watermarkX = (this.pageWidth - watermarkSize) / 2;
                const watermarkY = (this.pageHeight - watermarkSize) / 2;

                doc.addImage(this.logoPrefix + 'logo-ict.png', 'PNG', watermarkX, watermarkY, watermarkSize, watermarkSize);

                if (typeof doc.GState === 'function') {
                    doc.setGState(new doc.GState({ opacity: 1 }));
                }
            } catch (error) {
                console.warn('Could not add watermark:', error);
            }
        }
        */

        // === CONTENT SECTION ===
        // "diberikan kepada :" dan nama - turun 8pt dari posisi sebelumnya
        let yPosHeader = 75 - 17 + 8; // Turun 8pt

        // "diberikan kepada :"
        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0); // Hitam pekat
        doc.text('diberikan kepada :', this.pageWidth / 2, yPosHeader, { align: 'center' });
        yPosHeader += 18;

        // Student name (LARGE, BOLD, BLACK)
        doc.setFontSize(36);
        doc.setFont('times', 'bold');
        doc.setTextColor(0, 0, 0); // Hitam pekat
        doc.text(certData.studentName, this.pageWidth / 2, yPosHeader, { align: 'center' });

        // Teks deskripsi - tetap di posisi semula (tidak ikut turun)
        let yPos = 75 - 17 + 18 + 25 - 6; // Dinaikkan 6mm dari posisi asli (turun 4mm dari posisi sebelumnya)

        // Get lembaga full name
        const lembagaForText = certData.lembaga || certData.data?.lembaga || this.detectLembagaFromClass(certData.studentClass) || 'SMPITA';
        const lembagaName = this.getLembagaName(certData.studentClass, lembagaForText);

        // Main description text
        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0); // Hitam pekat

        const totalHafalanRaw = certData.jumlahHafalan ?? certData.data?.students?.jumlah_hafalan ?? certData.data?.jumlah_hafalan ?? certData.totalHafalan ?? (certData.hafalanInfo ? certData.hafalanInfo.totalJuz : 'xx');
        const totalHafalan = this.formatHafalan(totalHafalanRaw);

        const text1 = `Sebagai Peserta Didik Program Tahfidz ${lembagaName},`;
        const text1_2 = `dengan jumlah setoran hafalan : ${totalHafalan} Juz.`;
        doc.text(text1, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 250 });
        yPos += 7; // Jarak sedikit ke TP

        // Baris "Tahun Pelajaran" hanya untuk SDITA
        if (lembagaForText === 'SDITA') {
            const date = new Date(certData.date || new Date());
            const year = date.getFullYear();
            const month = date.getMonth() + 1;
            const academicYear = month >= 7 ? `${year}/${year + 1}` : `${year - 1}/${year}`;
            doc.text(`Tahun Pelajaran ${academicYear}`, this.pageWidth / 2, yPos, { align: 'center' });
            yPos += 8; // Konsisten 8mm
        }

        doc.text(text1_2, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 250 });
        yPos += 14; // Jarak antar paragraf (lebih besar)

        const text2 = 'Kepada-nya kami berikan penghargaan setinggi-tingginya, semoga tanda penghargaan ini menjadi motivasi';
        doc.text(text2, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 250 });
        yPos += 8; // Konsisten 8mm

        const text3 = 'untuk menambah hafalan dan menjaganya serta dapat meningkatkan ketaqwaan kepada Allah';
        doc.text(text3, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 250 });
        yPos += 8; // Konsisten 8mm

        const text4 = 'dimanapun berada baik saat dikeramaian maupun saat seorang diri.';
        doc.text(text4, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 250 });
        yPos += 30;

        // Date - naik 8pt, naik 5pt, naik 6pt, turun 3pt = total naik 16pt
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0); // Hitam pekat
        const formattedDate = this.formatDate(certData.date);
        doc.text(`Pangkalpinang, ${formattedDate}`, this.pageWidth / 2, yPos - 16, { align: 'center' });

        // === SIGNATURE SECTION ===
        const sigYPos = 160; // Posisi label "Mudir Umum" dan "Kepala Sekolah" (turun 5mm)
        const sigNameYPos = 190; // Posisi nama (turun 5mm)
        const leftX = 70; // Posisi kiri
        const rightX = this.pageWidth - 70; // Posisi kanan

        // Left signature (Mudir Umum) - gunakan config terpusat
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0); // Hitam pekat
        doc.text(this.config.mudir.title, leftX, sigYPos, { align: 'center' });

        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text(this.config.mudir.name, leftX, sigNameYPos, { align: 'center' });

        // Determine lembaga for signature
        const lembagaForSig = certData.lembaga || certData.data?.lembaga || this.detectLembagaFromClass(certData.studentClass) || 'SMPITA';
        const kepsekInfo = this.getKepsekByLembaga(certData.studentClass, lembagaForSig);

        // Right signature (Kepala Sekolah)
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0); // Hitam pekat
        doc.text(kepsekInfo.title || 'Kepala Sekolah', rightX, sigYPos, { align: 'center' });

        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text(kepsekInfo.name, rightX, sigNameYPos, { align: 'center' });
    }

    // Generate Ijazah Tahfizh Al-Qur'an Certificate
    async generateIjazahTahfizhCertificate(doc, certData) {
        // =========================================================
        // HALAMAN 1: IJAZAH UTAMA
        // Portrait A4 (210×297mm) — pastikan jsPDF dibuat portrait
        // =========================================================
        const PW = 210; // page width portrait

        const lembagaCode = certData.lembaga || certData.data?.lembaga || this.detectLembagaFromClass(certData.studentClass) || 'MTA';
        const student = certData.data?.students || certData.data || {};
        const date = new Date(certData.date || new Date());
        const tahun = date.getFullYear();

        // Bulan Romawi untuk nomor ijazah
        const BULAN_ROMAWI = ['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'];
        const bulanRomawi = BULAN_ROMAWI[date.getMonth()];

        // Nomor ijazah — gunakan certNumber yang sudah diformat oleh IjazahNumbering
        // Jika belum berformat lengkap, buat dari komponen yang ada
        let nomorIjazah = certData.certNumber || '001';
        // Jika certNumber hanya angka/urut, lengkapi formatnya
        if (!nomorIjazah.includes('/')) {
            const urutPadded = String(nomorIjazah).padStart(3, '0');
            const prefix = certData.prefixIjazah || `IJZ-TFHZ/${lembagaCode}-ICAT`;
            nomorIjazah = `${urutPadded}/${prefix}/${bulanRomawi}/${tahun}`;
        }

        // Predikat (sesuai blueprint: ≥91 MUMTAZ, ≥87 JAYYID JIDDAN, ≥75 JAYYID)
        const score = parseFloat(certData.score) || 0;

        // Data santri
        const namaLengkap = certData.studentName || student.nama || '___________________';
        const ttl = (() => {
            const tl = student.tempat_lahir || '';
            const tgl = student.tanggal_lahir
                ? new Date(student.tanggal_lahir).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
                : '';
            if (tl && tgl) return `${tl}, ${tgl}`;
            return tl || tgl || '___________________';
        })();
        const namaAyah = student.nama_ayah || '___________________';
        const nisn = student.nisn || '___________________';
        const totalJuz = certData.totalJuz || certData.juz || student.jumlah_hafalan || 0;
        const tahunAjaran = certData.tahunAjaran || (() => {
            const y = new Date().getFullYear();
            return new Date().getMonth() >= 6 ? `${y}/${y+1}` : `${y-1}/${y}`;
        })();
        const formattedDate = date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

        // Penandatangan kanan: Kepala Sekolah sesuai lembaga
        const kepsekInfo = this.getKepsekByLembaga(certData.studentClass, lembagaCode);

        let yPos = 15;

        // === BORDER HALAMAN 1 ===
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(1.5);
        doc.rect(8, 8, PW - 16, 297 - 16);
        doc.setLineWidth(0.4);
        doc.rect(11, 11, PW - 22, 297 - 22);

        // === LOGO KIRI (ICT) ===
        try {
            const ictLogoPath = this.logoPrefix + 'logo_ict.png';
            const ictBase64 = await this.getImageBase64(ictLogoPath);
            if (ictBase64) {
                doc.addImage(ictBase64, 'PNG', 18, yPos, 18, 18);
            }
        } catch(e) { /* logo tidak ada, skip */ }

        // === LOGO KANAN (Lembaga) ===
        try {
            const logoPath = this.getLogoPath(lembagaCode);
            doc.addImage(logoPath, 'PNG', PW - 36, yPos, 18, 18);
        } catch(e) { /* skip */ }

        // === KOP LEMBAGA (teks tengah) ===
        yPos += 3;
        doc.setFontSize(11);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text('Pondok Pesantren Islamic Centre At-Tauhid Bangka Belitung', PW / 2, yPos, { align: 'center' });
        yPos += 5;

        doc.setFontSize(10);
        doc.text('Manzhumah Takhoshush Al-Qur\'an At-Tauhid', PW / 2, yPos, { align: 'center' });
        yPos += 4;

        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.text('Jl. Gerunggang dalam RT 08 RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang, Kota Pangkalpinang', PW / 2, yPos, { align: 'center' });
        yPos += 5;

        // Garis pemisah ganda
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.8);
        doc.line(18, yPos, PW - 18, yPos);
        yPos += 1;
        doc.setLineWidth(0.3);
        doc.line(18, yPos, PW - 18, yPos);
        yPos += 8;

        // === BISMILLAH & PRAISE ===
        // Load font Amiri (kaligrafi Arab klasik) terlebih dulu
        if (!window._amiriFontLoaded) {
            try {
                const fontFace = new FontFace(
                    'AmiriBismillah',
                    'url(https://fonts.gstatic.com/s/amiri/v27/J7aRnpd8CGxBHpUrhLQI74NL.woff2)',
                    { weight: '400' }
                );
                const fontFaceBold = new FontFace(
                    'AmiriBismillah',
                    'url(https://fonts.gstatic.com/s/amiri/v27/J7acnpd8CGxBHp2VkZY4xJ9CGyAa.woff2)',
                    { weight: '700' }
                );
                await fontFace.load();
                await fontFaceBold.load();
                document.fonts.add(fontFace);
                document.fonts.add(fontFaceBold);
                await document.fonts.ready;
                window._amiriFontLoaded = true;
                console.log('✅ Font Amiri loaded');
            } catch (e) {
                console.warn('⚠️ Failed to load Amiri font:', e);
            }
        }

        const arabicLines = [
            { text: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ', size: 16, weight: '400' },
            { text: 'الْحَمْدُ لِلَّهِ وَالصَّلَاةُ وَالسَّلَامُ عَلَى رَسُولِ اللَّهِ، لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ', size: 13, weight: '400' }
        ];

        try {
            // Canvas resolusi tinggi
            const canvas = document.createElement('canvas');
            const canvasW = 2000;
            const canvasH = 260;
            canvas.width = canvasW;
            canvas.height = canvasH;
            const ctx = canvas.getContext('2d');

            // Background putih
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, canvasW, canvasH);

            // Anti-aliasing maksimal
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            ctx.fillStyle = '#000000';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.direction = 'rtl';

            const fontFamily = window._amiriFontLoaded
                ? '"AmiriBismillah", "Amiri", "Traditional Arabic", serif'
                : '"Traditional Arabic", "Amiri", "Scheherazade", "Arial", serif';

            // Multiplier untuk ukuran besar (DPI tinggi)
            const dpi = 4;

            // Layout
            let cYPos = 60;
            arabicLines.forEach((line, idx) => {
                const fontSize = line.size * dpi;
                ctx.font = `${line.weight} ${fontSize}px ${fontFamily}`;
                ctx.fillText(line.text, canvasW / 2, cYPos);
                cYPos += 120;
            });

            // Convert canvas ke image PNG
            const imgData = canvas.toDataURL('image/png');
            const pdfImgW = 160;
            const pdfImgH = 20.8; // proporsional (canvas ratio 2000:260)
            doc.addImage(imgData, 'PNG', (PW - pdfImgW) / 2, yPos - 4, pdfImgW, pdfImgH);
            yPos += pdfImgH - 2;
        } catch (e) {
            console.warn('Canvas Arabic rendering failed:', e);
            doc.setFont('times', 'bolditalic');
            doc.setFontSize(12);
            doc.text('Bismillahirrahmanirrahim', PW / 2, yPos, { align: 'center' });
            yPos += 6;
            doc.setFont('times', 'italic');
            doc.setFontSize(8.5);
            doc.text("Alhamdulillahi Rabbil 'Alamin, wash-Sholatu was-Salamu 'ala Asyrofil Anbiya'i wal Mursalin wa 'ala Alihi wa Shahbihi Ajma'in", PW / 2, yPos, { align: 'center' });
            yPos += 9;
        }

        // === JUDUL IJAZAH ===
        doc.setFontSize(26);
        doc.setFont('helvetica', 'bold');
        doc.text('IJAZAH TAHFIZH AL-QUR\'AN', PW / 2, yPos, { align: 'center' });
        yPos += 7;

        // === NOMOR IJAZAH ===
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`Nomor: ${nomorIjazah}`, PW / 2, yPos, { align: 'center' });
        yPos += 12;

        // Garis ornamen
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.3);
        doc.line(25, yPos, PW / 2 - 6, yPos);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setFillColor(0, 0, 0);
        // Vertical diamond
        doc.triangle(PW / 2, yPos - 1.2, PW / 2 - 0.8, yPos + 0.3, PW / 2 + 0.8, yPos + 0.3, 'F');
        doc.triangle(PW / 2, yPos + 1.8, PW / 2 - 0.8, yPos + 0.3, PW / 2 + 0.8, yPos + 0.3, 'F');
        // Horizontal diamond
        doc.triangle(PW / 2 - 1.5, yPos + 0.3, PW / 2, yPos - 0.5, PW / 2, yPos + 1.1, 'F');
        doc.triangle(PW / 2 + 1.5, yPos + 0.3, PW / 2, yPos - 0.5, PW / 2, yPos + 1.1, 'F');
        doc.line(PW / 2 + 6, yPos, PW - 25, yPos);
        yPos += 10;

        // === PEMBUKA ===
        doc.setFontSize(10.5);
        doc.setFont('helvetica', 'bold');
        doc.text('Kepala Manzhumah Takhoshush Al Qur\'an At Tauhid Pangkalpinang', PW / 2, yPos, { align: 'center' });
        yPos += 6;
        doc.setFont('helvetica', 'italic');
        doc.text('Menerangkan dengan sebenarnya bahwa:', PW / 2, yPos, { align: 'center' });
        yPos += 10;

        // === DATA SANTRI ===
        doc.setFontSize(11);
        const labelX = 42;
        const colonX = 100;
        const valueX = 104;

        const rows = [
            ['Nama',             namaLengkap],
            ['Tempat / Tgl. Lahir', ttl],
            ['Nama Ayah',        namaAyah],
            ['NISN',             nisn],
        ];
        rows.forEach(([label, val]) => {
            doc.setFont('helvetica', 'normal');
            doc.text(label, labelX, yPos);
            doc.text(':', colonX, yPos);
            doc.setFont('helvetica', 'bold');
            doc.text(String(val), valueX, yPos);
            yPos += 7;
        });
        yPos += 5;

        // === REDAKSI UTAMA ===
        doc.setFontSize(10.5);
        doc.setFont('helvetica', 'normal');
        doc.text('Telah menyelesaikan hafalan Al-Qur\'an sebanyak', PW / 2, yPos, { align: 'center' });
        yPos += 9;

        doc.setFontSize(22);
        doc.setFont('helvetica', 'bold');
        doc.text(`${this.formatHafalan(totalJuz)} JUZ`, PW / 2, yPos, { align: 'center' });
        yPos += 9;

        doc.setFontSize(10.5);
        doc.setFont('helvetica', 'normal');
        doc.text('dan dinyatakan LULUS dalam Ujian Tahfizh Akhir', PW / 2, yPos, { align: 'center' });
        yPos += 5;
        doc.text('yang diselenggarakan oleh Manzhumah Takhoshush Al Qur\'an At Tauhid Pangkalpinang', PW / 2, yPos, { align: 'center' });
        yPos += 5;
        doc.text(`Tahun Ajaran ${tahunAjaran}`, PW / 2, yPos, { align: 'center' });
        yPos += 10;

        doc.text('dengan Predikat:', PW / 2, yPos, { align: 'center' });
        yPos += 6;

        // Draw rectangle box around predikat text
        const predikatText = this.getIjazahPredikat(score);
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        
        const boxWidth = 90;
        const boxHeight = 10;
        const boxX = (PW - boxWidth) / 2;
        const boxY = yPos - 7;
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.5);
        doc.rect(boxX, boxY, boxWidth, boxHeight);
        
        doc.text(predikatText, PW / 2, yPos, { align: 'center' });
        yPos += boxHeight + 4;

        // === REDAKSI PENUTUP ===
        doc.setFontSize(9.5);
        doc.setFont('helvetica', 'italic');
        doc.text('Ijazah ini diterbitkan sebagai bukti resmi pencapaian hafalan dan sebagai pengingat', PW / 2, yPos, { align: 'center' });
        yPos += 5;
        doc.text('amanah untuk senantiasa menjaga serta mengamalkan Al-Qur\'an Al-Karim.', PW / 2, yPos, { align: 'center' });
        yPos += 12;

        // === TANGGAL ===
        doc.setFontSize(10.5);
        doc.setFont('helvetica', 'normal');
        doc.text(`Pangkalpinang, ${formattedDate}`, PW / 2, yPos, { align: 'center' });
        yPos += 20;

        // === TANDA TANGAN ===
        // Kiri: Mudir Ma'had  |  Kanan: Kepala Lembaga
        const leftSigX  = 52;
        const rightSigX = PW - 52;

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(this.config.mudir.title, leftSigX, yPos, { align: 'center' });
        doc.text(kepsekInfo.title || 'Kepala Sekolah', rightSigX, yPos, { align: 'center' });

        // Spasi tanda tangan
        doc.setLineWidth(0.3);
        doc.line(leftSigX - 22, yPos + 22, leftSigX + 22, yPos + 22);
        doc.line(rightSigX - 22, yPos + 22, rightSigX + 22, yPos + 22);

        doc.setFontSize(10.5);
        doc.setFont('helvetica', 'bold');
        doc.text(this.config.mudir.name, leftSigX, yPos + 26, { align: 'center' });
        doc.text(kepsekInfo.name, rightSigX, yPos + 26, { align: 'center' });

        // =========================================================
        // HALAMAN 2: DAFTAR NILAI
        // =========================================================
        doc.addPage();

        // Border halaman 2
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(1.5);
        doc.rect(8, 8, PW - 16, 297 - 16);
        doc.setLineWidth(0.4);
        doc.rect(11, 11, PW - 22, 297 - 22);

        let y2 = 20;

        // KOP ringkas halaman 2
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text('NILAI UJIAN AKHIR TAHFIZH', PW / 2, y2, { align: 'center' });
        y2 += 6;
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`Tahun Pelajaran ${tahunAjaran}`, PW / 2, y2, { align: 'center' });
        y2 += 3;
        doc.setLineWidth(0.5);
        doc.line(18, y2, PW - 18, y2);
        y2 += 8;

        // Identitas santri
        doc.setFontSize(10.5);
        const id2Rows = [
            ['Nama Siswa',  namaLengkap],
            ['Kelas', certData.studentClass || student.kelas || '-'],
        ];
        id2Rows.forEach(([lbl, val]) => {
            doc.setFont('helvetica', 'normal');
            doc.text(lbl, 25, y2);
            doc.text(':', 65, y2);
            doc.setFont('helvetica', 'bold');
            doc.text(String(val), 68, y2);
            y2 += 6;
        });
        y2 += 6;

        // Tabel nilai
        const examRows = certData.allRows || [];
        const colNo   = 25, colJuz = 45, colNilai = 160;
        const rowH = 8;

        // Header tabel
        doc.setFillColor(240, 235, 220);
        doc.rect(20, y2 - 5, PW - 40, rowH, 'F');
        doc.setDrawColor(0);
        doc.setLineWidth(0.3);
        doc.rect(20, y2 - 5, PW - 40, rowH);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text('NO', colNo, y2, { align: 'center' });
        doc.text('Juz yang Diuji', colJuz + 30, y2, { align: 'center' });
        doc.text('Nilai', colNilai, y2, { align: 'center' });
        y2 += rowH;

        // Baris data
        doc.setFont('helvetica', 'normal');
        examRows.forEach((r, i) => {
            const rowY = y2 + (i * rowH);
            if (i % 2 === 0) {
                doc.setFillColor(252, 250, 245);
                doc.rect(20, rowY - 5, PW - 40, rowH, 'F');
            }
            doc.setDrawColor(200, 190, 170);
            doc.rect(20, rowY - 5, PW - 40, rowH);
            const juzNum = r.juz || r.juz_number || r.juz_tested || '?';
            const nilaiVal = r.total_score || r.score || 0;
            const remTag = r._capped ? ' (R)' : '';
            doc.text(String(i + 1), colNo, rowY, { align: 'center' });
            doc.text(`Juz ${juzNum}`, colJuz + 30, rowY, { align: 'center' });
            doc.setFont('helvetica', r._capped ? 'italic' : 'bold');
            doc.text(`${nilaiVal}${remTag}`, colNilai, rowY, { align: 'center' });
            doc.setFont('helvetica', 'normal');
        });

        // Baris rata-rata
        const avgY = y2 + (examRows.length * rowH);
        doc.setFillColor(235, 225, 200);
        doc.rect(20, avgY - 5, PW - 40, rowH, 'F');
        doc.setDrawColor(0);
        doc.setLineWidth(0.4);
        doc.rect(20, avgY - 5, PW - 40, rowH);
        doc.setFont('helvetica', 'bold');
        doc.text('Rata-rata', colJuz + 30, avgY, { align: 'center' });
        doc.text(parseFloat(score).toFixed(1), colNilai, avgY, { align: 'center' });

        // Catatan remidial
        const hasRemedial = examRows.some(r => r._capped);
        if (hasRemedial) {
            const noteY = avgY + rowH + 3;
            doc.setFontSize(8);
            doc.setFont('helvetica', 'italic');
            doc.text('* (R) = Nilai remidial, dicap maksimal 86 sesuai ketentuan', 20, noteY);
        }

        // Tanda tangan halaman 2
        const sig2Y = 265;
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(`Pangkalpinang, ${formattedDate}`, PW / 2, sig2Y, { align: 'center' });

        doc.text(this.config.mudir.title, leftSigX, sig2Y + 10, { align: 'center' });
        doc.text(kepsekInfo.title || 'Kepala Sekolah', rightSigX, sig2Y + 10, { align: 'center' });

        doc.setLineWidth(0.3);
        doc.line(leftSigX - 22, sig2Y + 30, leftSigX + 22, sig2Y + 30);
        doc.line(rightSigX - 22, sig2Y + 30, rightSigX + 22, sig2Y + 30);

        doc.setFont('helvetica', 'bold');
        doc.text(this.config.mudir.name, leftSigX, sig2Y + 34, { align: 'center' });
        doc.text(kepsekInfo.name, rightSigX, sig2Y + 34, { align: 'center' });
    }

    // Generate Prestasi Certificate (Achievement/Ranking Certificate)
    async generatePrestasiCertificate(doc, certData) {
        // Draw border
        this.drawBorder(doc);

        // Get lembaga - prioritize from database, fallback to class detection
        const lembaga = certData.data?.lembaga || this.detectLembagaFromClass(certData.studentClass);

        // Draw header with logo
        await this.drawHeader(doc, '', lembaga);

        let yPos = 75;

        // Subtitle - UJIAN TENGAH/AKHIR SEMESTER [LEMBAGA] AT TAUHID PANGKALPINANG
        const examCategoryText = certData.examCategory === 'Tengah Semester' ? 'TENGAH' : 'AKHIR';
        const lembagaName = lembaga === 'SDITA' ? 'SDITA' :
            lembaga === 'SMPITA' ? 'SMPITA' :
                lembaga === 'SMAITA' ? 'SMAITA' : 'MTA';

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        doc.text(`UJIAN ${examCategoryText} SEMESTER ${lembagaName} AT TAUHID PANGKALPINANG`, this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 6;

        // Nomor Sertifikat
        const semester = certData.semester || '1';
        const certNumber = certData.certNumber || '025';
        const certNumberText = `Nomor: IC - AT / S${semester}/SRT/${certNumber}`;

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        doc.text(certNumberText, this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 12;

        // "Diberikan kepada:"
        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        doc.text('Diberikan kepada:', this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 10;

        // Student name (tanpa kurung)
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text(certData.studentName, this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 12;

        // Main text
        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        doc.text('Sebagai penghargaan atas prestasi yang diraih sebagai', this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 7;

        // Rank dengan format yang benar
        const semesterText = certData.semester === '2' ? '2' : '1';
        const examType = certData.examCategory === 'Tengah Semester' ? 'Tengah' : 'Akhir';
        const rankText = certData.rankText || 'Juara 1';

        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        const rankLine = `${rankText} Ujian Tahfidz ${examType} Semester ${semesterText} dari seluruh Halaqah`;
        doc.text(rankLine, this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 7;

        // "di Ponpes Islamic Centre At-Tauhid Bangka Belitung"
        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        doc.text('di Ponpes Islamic Centre At-Tauhid Bangka Belitung.', this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 12;

        // Motivational text
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        const motivText = 'Semoga pencapaian ini menjadi motivasi untuk terus berprestasi dan meningkatkan kualitas belajar,';
        doc.text(motivText, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 240 });
        yPos += 8; // Konsisten 8mm

        doc.text('serta ketakwaan kepada Allah Ta\'ala dimanapun berada baik saat dikeramaian maupun saat seorang diri.', this.pageWidth / 2, yPos, { align: 'center', maxWidth: 250 });

        // Determine lembaga for signature
        const lembagaForSig = certData.lembaga || certData.data?.lembaga || this.detectLembagaFromClass(certData.studentClass) || 'SMPITA';
        // Footer - Prestasi hanya kepala sekolah
        this.drawFooter(doc, certData.date, null, certData.studentClass, 'kepsek_only', false, lembagaForSig);
    }

    // Generate Prestasi Per Halaqah Certificate (Achievement per Halaqah)
    async generatePrestasiPerHalaqahCertificate(doc, certData) {
        // Draw border
        this.drawBorder(doc);

        // Get lembaga - prioritize from database, fallback to class detection
        const lembaga = certData.data?.lembaga || this.detectLembagaFromClass(certData.studentClass);

        // Draw header with logo
        await this.drawHeader(doc, '', lembaga);

        let yPos = 75;

        // Subtitle - UJIAN TAHFIZH TENGAH/AKHIR SEMESTER [LEMBAGA] AT TAUHID PANGKALPINANG
        const examCategoryText = certData.examCategory === 'Tengah Semester' ? 'TENGAH' : 'AKHIR';
        const lembagaFullName = lembaga === 'SDITA' ? 'SDITA' :
            lembaga === 'SMPITA' ? 'SMPITA' :
                lembaga === 'SMAITA' ? 'SMAITA/SMA/MTA' : 'MTA';

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        doc.text(`UJIAN TAHFIZH ${examCategoryText} SEMESTER ${lembagaFullName} AT TAUHID PANGKALPINANG`, this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 6;

        // Nomor Sertifikat - format baru sesuai gambar
        const semester = certData.semester || '1';
        const certNumber = certData.certNumber || 'NO URUT [GENERATRE]';
        const certNumberText = `Nomor: IC-AT/S${semester}/SRT/${certNumber}`;

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        doc.text(certNumberText, this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 12;

        // "Diberikan kepada:"
        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        doc.text('Diberikan kepada:', this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 10;

        // Student name (tanpa kurung)
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text(certData.studentName, this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 12;

        // Main text - sesuai format baru
        const semesterText = certData.semester === '2' ? '2' : '1';
        const examType = certData.examCategory === 'Tengah Semester' ? 'Tengah' : 'Akhir';
        const rankInHalaqah = certData.rankInHalaqah || '1';
        const studentClass = certData.studentClass || 'kelas';
        const totalHafalanRaw = certData.data?.jumlah_hafalan || certData.totalHafalan || certData.juz || 'xx';
        const totalHafalan = this.formatHafalan(totalHafalanRaw);

        // Dapatkan tahun ajaran secara dinamis dari tanggal sertifikat
        const dateObj = new Date(certData.date || new Date());
        const year = dateObj.getFullYear();
        const month = dateObj.getMonth() + 1;
        const tahunAjaran = month >= 7 ? `${year}/${year + 1}` : `${year - 1}/${year}`;

        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        const mainText = `Sebagai penghargaan atas keberhasilan mengikuti Ujian Tahfidz ${examType} semester ${semesterText}`;
        doc.text(mainText, this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 7;

        const mainText2 = `tahun ${tahunAjaran} berhasil Meraih Peringkat ${rankInHalaqah} di kelas ${studentClass} dengan total hafalan ${totalHafalan} Juz`;
        doc.text(mainText2, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 250 });
        yPos += 12;

        // Tabel Nilai dan Predikat
        const tableY = yPos;
        const tableWidth = 120;
        const tableX = (this.pageWidth - tableWidth) / 2;
        const cellHeight = 8;

        // Header tabel
        doc.setFillColor(240, 240, 240);
        doc.rect(tableX, tableY, tableWidth / 2, cellHeight, 'F');
        doc.rect(tableX + tableWidth / 2, tableY, tableWidth / 2, cellHeight, 'F');

        // Ambil nilai dan predikat dari certData
        const nilaiText = certData.score ? `nilai_ ${certData.score}` : 'nilai_ xx';
        const predikatValue = certData.score ? this.getPredikat(certData.score) : 'xx';
        const predikatText = `Predikat_ ${predikatValue}`;

        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text(nilaiText, tableX + tableWidth / 4, tableY + 5.5, { align: 'center' });
        doc.text(predikatText, tableX + (tableWidth * 3 / 4), tableY + 5.5, { align: 'center' });

        // Border tabel
        doc.setDrawColor(0, 0, 0);
        doc.setLineWidth(0.3);
        doc.rect(tableX, tableY, tableWidth, cellHeight);
        doc.line(tableX + tableWidth / 2, tableY, tableX + tableWidth / 2, tableY + cellHeight);

        yPos += cellHeight + 10;

        // Motivational text
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        const motivText = 'Semoga pencapaian ini menjadi motivasi untuk terus berprestasi dan meningkatkan kualitas Hafalan';
        doc.text(motivText, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 240 });
        yPos += 8; // Konsisten 8mm

        doc.text('dan semangat menjaga hafalan. Bertaqwalah kepada Allah Ta\'ala dimanapun berada', this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 8; // Konsisten 8mm

        doc.text('baik saat dikeramaian maupun saat seorang diri.', this.pageWidth / 2, yPos, { align: 'center' });

        // Determine lembaga for signature
        const lembagaForSig = certData.lembaga || certData.data?.lembaga || this.detectLembagaFromClass(certData.studentClass) || 'SMPITA';
        // Footer - Prestasi per halaqah menggunakan Guru Halaqah + Kepala Sekolah
        this.drawFooter(doc, certData.date, guruHalaqahName, certData.studentClass, 'guru_kepsek', false, lembagaForSig);
    }

    // Draw footer with signatures
    drawFooter(doc, date, examiner, studentClass, signatureType = 'full', needsLegend = false, explicitLembaga = null) {
        const yPos = this.pageHeight - 90; // Naik 15pt/mm sesuai permintaan

        // Date - turun 4pt
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(60, 60, 60);
        const formattedDate = this.formatDate(date);
        doc.text(`Pangkalpinang, ${formattedDate} `, this.pageWidth / 2, yPos + 20 + 4, { align: 'center' });

        const sigYPos = yPos + 20 + 10 + 9; // Tambah spacing antara tanggal dan label + turun 9mm (naik 5mm dari sebelumnya)

        if (signatureType === 'examiner_only') {
            // Kenaikan Juz - hanya penguji
            if (examiner) {
                doc.setFontSize(9);
                doc.setTextColor(60, 60, 60);
                doc.text('Penguji', this.pageWidth / 2, sigYPos, { align: 'center' });

                doc.setFontSize(10);
                doc.setFont('helvetica', 'bold');
                doc.setTextColor(0, 0, 0);
                doc.text(examiner, this.pageWidth / 2, sigYPos + 15, { align: 'center' });
            }
        } else if (signatureType === 'guru_kepsek') {
            // Kenaikan Juz - Guru Halaqah + Kepala Sekolah
            const leftX = 60;
            const rightX = this.pageWidth - 60;
            const kepsekInfo = this.getKepsekByLembaga(studentClass, explicitLembaga);

            // Left signature (Kepala Sekolah)
            doc.setFontSize(9);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(40, 40, 40);
            doc.text('Kepala Sekolah', leftX, sigYPos, { align: 'center' });

            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(0, 0, 0);
            doc.text(kepsekInfo.name, leftX, sigYPos + 20, { align: 'center' });

            // Right signature (Guru Halaqah)
            doc.setFontSize(9);
            doc.setTextColor(40, 40, 40);
            doc.text('Guru Halaqah', rightX, sigYPos, { align: 'center' });

            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(0, 0, 0);
            // Tampilkan nama guru dari data atau placeholder
            const guruName = examiner || '(Sesuai guru halaqah masing-masing)';
            doc.text(guruName, rightX, sigYPos + 20, { align: 'center' });
        } else if (signatureType === 'kepsek_only') {
            // Pekanan, Tengah Semester, Akhir Semester - hanya kepala sekolah sesuai lembaga
            const kepsekInfo = this.getKepsekByLembaga(studentClass, explicitLembaga);
            const leftX = 60;

            doc.setFontSize(9);
            doc.setTextColor(40, 40, 40);
            doc.text('Kepala Sekolah', leftX, sigYPos, { align: 'center' });

            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(0, 0, 0);
            doc.text(kepsekInfo.name, leftX, sigYPos + 15, { align: 'center' });
        } else if (signatureType === 'full') {
            // Ujian Akhir, Prestasi - Mudir Umum + Kepala Sekolah
            const leftX = 60;
            const rightX = this.pageWidth - 60;
            const kepsekInfo = this.getKepsekByLembaga(studentClass, explicitLembaga);

            // Left signature (Mudir Umum)
            doc.setFontSize(9);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(40, 40, 40);
            doc.text(this.config.mudir.title, leftX, sigYPos, { align: 'center' });

            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(0, 0, 0);
            doc.text(this.config.mudir.name, leftX, sigYPos + 20, { align: 'center' }); // Tambah spacing nama

            // Right signature (Kepala Sekolah)
            doc.setFontSize(9);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(40, 40, 40);
            doc.text(kepsekInfo.title || 'Kepala Sekolah', rightX, sigYPos, { align: 'center' });

            doc.setFontSize(10);
            doc.setFont('helvetica', 'bold');
            doc.setTextColor(0, 0, 0);
            doc.text(kepsekInfo.name, rightX, sigYPos + 20, { align: 'center' }); // Tambah spacing nama
        }
    }

    // Helper: Get Kepala Sekolah based on lembaga
    getKepsekByLembaga(studentClass, explicitLembaga = null) {
        // Prioritize explicitLembaga if provided
        let lembaga = explicitLembaga;

        if (!lembaga && studentClass) {
            lembaga = this.detectLembagaFromClass(studentClass);
        }

        if (!lembaga) lembaga = 'SMPITA'; // fallback

        return this.config.kepsek[lembaga] || this.config.kepsek['SMPITA'];
    }

    // Helper: Detect lembaga from class level
    detectLembagaFromClass(studentClass) {
        if (!studentClass) return null;

        const parts = studentClass.split(' ');
        if (parts.length === 0) return null;

        const level = parseInt(parts[0]);

        if (level >= 1 && level <= 6) return 'SDITA';
        if (level >= 7 && level <= 9) return 'SMPITA';
        if (level >= 10 && level <= 12) return 'SMAITA';

        return null;
    }

    // Helper: Get full lembaga name for KOP
    getLembagaFullName(lembaga) {
        const nameMap = {
            'SDITA': 'PROGRAM TAHFIDZ - SD ISLAM TAHFIZH AL-QUR\'AN AT TAUHID PANGKALPINANG',
            'SMPITA': 'PROGRAM TAHFIDZ - SMPITA PONPES ISLAMIC CENTRE AT TAUHID BANGKA BELITUNG',
            'SMAITA': 'PROGRAM TAHFIDZ - SMAITA PONPES ISLAMIC CENTRE AT TAUHID BANGKA BELITUNG',
            'MTA': 'PROGRAM TAHFIDZ - MANZHUMAH TAKHOSHUSH AL QUR\'AN PONPES ISLAMIC CENTRE AT TAUHID BANGKA BELITUNG'
        };
        return nameMap[lembaga] || 'Islamic Centre At-Tauhid';
    }

    // Helper: Get logo path based on lembaga
    getLogoPath(lembaga) {
        const prefix = this.logoPrefix || '/cetak/logo/';
        const lem = (lembaga || '').toString().toUpperCase().trim();

        if (lem.includes('SD')) return prefix + 'logo-sdita.png';
        if (lem.includes('SMP')) return prefix + 'logo-smpita.png';
        if (lem.includes('SMA')) return prefix + 'logo-smaita.png';
        if (lem.includes('MTA')) return prefix + 'logo-mta.png';

        return prefix + 'logo-smpita.png';
    }

    // Helper: Get logo format based on lembaga
    getLogoFormat(lembaga) {
        const formatMap = {
            'SDITA': 'PNG',
            'SMPITA': 'PNG', // FIXED: PNG instead of JPEG
            'SMAITA': 'PNG',
            'MTA': 'PNG'
        };
        return formatMap[lembaga] || 'PNG';
    }

    // Helper: Get full lembaga name
    getLembagaName(studentClass, explicitLembaga = null) {
        // Prioritize explicitLembaga
        let lembaga = explicitLembaga;

        if (!lembaga && studentClass) {
            const parts = studentClass.split(' ');
            if (parts.length > 0) {
                const level = parseInt(parts[0]);
                if (level >= 1 && level <= 6) {
                    lembaga = 'SDITA';
                } else if (level >= 7 && level <= 9) {
                    lembaga = 'SMPITA';
                } else if (level >= 10 && level <= 12) {
                    lembaga = 'SMAITA';
                }
            }
        }

        if (!lembaga) lembaga = 'SMPITA';

        // Map lembaga code to full name for certificate
        const lembagaMap = {
            'SDITA': 'Sekolah Dasar Islam Tahfizh Al-Qur\'an At-Tauhid Pangkalpinang',
            'SMPITA': 'Sekolah Menengah Pertama Islam Tahfizh Al-Qur\'an At-Tauhid Pangkalpinang',
            'SMAITA': 'Sekolah Menengah Atas Islam Tahfizh Al-Qur\'an At-Tauhid Pangkalpinang',
            'MTA': 'Manzhumah Takhoshush Al-Qur\'an At-Tauhid Pangkalpinang'
        };

        return lembagaMap[lembaga] || lembagaMap['SMPITA'];
    }

    // Helper: Get predikat based on score
    // Sesuai blueprint: MUMTAZ ≥91, JAYYID JIDDAN ≥87, JAYYID ≥75, MAQBUL <75
    getPredikat(score) {
        if (score >= 91) return 'MUMTAZ';
        if (score >= 87) return 'JAYYID JIDDAN';
        if (score >= 75) return 'JAYYID';
        return 'MAQBUL';
    }

    // Helper: Get predikat with translation for Ijazah
    getIjazahPredikat(score) {
        if (score >= 91) return 'MUMTAZ (Istimewa)';
        if (score >= 87) return 'JAYYID JIDDAN (Baik)';
        if (score >= 75) return 'JAYYID (Cukup)';
        return 'MAQBUL (Kurang)';
    }

    // Helper: Generate certificate number
    generateCertNumber(certData) {
        // Format: YYYY-LEMBAGA-COUNTER
        // Contoh: 2025-SMPITA-001
        const year = new Date().getFullYear();
        const lembaga = certData.data?.lembaga || this.detectLembagaFromClass(certData.studentClass) || 'SMPITA';

        // Generate counter berdasarkan timestamp untuk uniqueness
        const timestamp = Date.now();
        const counter = String(timestamp).slice(-4); // Ambil 4 digit terakhir

        return `${year}-${lembaga}-${counter}`;
    }

    // Helper: Format date
    formatDate(dateStr) {
        const date = new Date(dateStr);
        const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
            'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()} `;
    }

    // Helper: Generate filename
    generateFilename(certData) {
        let type = 'Ujian';

        if (certData.type === 'pekanan') {
            type = 'Pekanan';
        } else if (certData.type === 'kenaikan_juz') {
            type = 'KenaikanJuz';
        } else if (certData.type === 'tengah_semester') {
            type = 'TengahSemester';
        } else if (certData.type === 'akhir_semester') {
            type = 'AkhirSemester';
        } else if (certData.type === 'ujian_akhir') {
            type = 'UjianAkhir';
        } else if (certData.type === 'prestasi') {
            type = 'Prestasi';
        }

        const name = certData.studentName.replace(/\s+/g, '_');
        const date = new Date().toISOString().split('T')[0];
        return `Sertifikat_${type}_${name}_${date}.pdf`;
    }

    // Helper: Convert hex to RGB
    hexToRgb(hex) {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
            r: parseInt(result[1], 16),
            g: parseInt(result[2], 16),
            b: parseInt(result[3], 16)
        } : { r: 102, g: 126, b: 234 }; // default blue
    }

    // Generate Custom Prestasi Certificate (untuk juara custom)
    async generateCustomPrestasiCertificate(doc, certData) {
        // Draw border
        this.drawBorder(doc);

        // Get lembaga
        const lembaga = certData.lembaga || certData.data?.lembaga || this.detectLembagaFromClass(certData.studentClass);

        // === WATERMARK untuk sertifikat custom ===
        try {
            // Save state
            doc.saveGraphicsState();

            // Set opacity untuk watermark (transparan) - FIXED: Safety check for GState
            if (typeof doc.GState === 'function') {
                doc.setGState(new doc.GState({ opacity: 0.1 }));
            }

            // Logo di tengah halaman
            const watermarkSize = 80; // Ukuran besar untuk watermark
            const watermarkX = (this.pageWidth - watermarkSize) / 2;
            const watermarkY = (this.pageHeight - watermarkSize) / 2;

            // Pilih logo berdasarkan lembaga
            if (lembaga === 'SDITA') {
                // Watermark logo SDITA untuk SDITA
                const logoPath = this.getLogoPath('SDITA');
                const logoFormat = this.getLogoFormat('SDITA');
                doc.addImage(logoPath, logoFormat, watermarkX, watermarkY, watermarkSize, watermarkSize);
            } else {
                // Watermark logo ICT untuk SMPITA, SMAITA, MTA - FIXED: ikon-ict.png
                const ictLogoPath = this.logoPrefix + 'logo_ict.png';
                const ictBase64 = await this.getImageBase64(ictLogoPath);
                if (ictBase64) {
                    doc.addImage(ictBase64, 'PNG', watermarkX, watermarkY, watermarkSize, watermarkSize);
                }
            }

            // Restore state
            doc.restoreGraphicsState();
        } catch (error) {
            console.warn('Could not add watermark:', error);
            try { doc.restoreGraphicsState(); } catch (e) { }
        }

        // Draw header with logo
        this.drawHeader(doc, '', lembaga);

        let yPos = 71;

        // Subtitle - sesuai kategori & juaraType
        const juaraType = certData.juaraType;
        const lembagaName = lembaga === 'SDITA' ? 'SDITA' :
            lembaga === 'SMPITA' ? 'SMPITA' :
                lembaga === 'SMAITA' ? 'SMAITA' : 'MTA';

        let subtitleText = '';
        if (juaraType === 'umum_jenjang') {
            subtitleText = `UJIAN AKHIR PROGRAM TAHFIZH ${lembagaName} AT TAUHID PANGKALPINANG`;
        } else {
            const examCategoryText = certData.examCategory === 'Tengah Semester' ? 'TENGAH' : 'AKHIR';
            subtitleText = `UJIAN TAHFIZH ${examCategoryText} SEMESTER ${lembagaName} AT TAUHID PANGKALPINANG`;
        }

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        doc.text(subtitleText, this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 6;

        // Nomor Sertifikat
        const semester = certData.semester || '1';
        const certNumber = certData.certNumber || this.generateCertNumber(certData);
        const certNumberText = `Nomor: IC-AT/S${semester}/SRT/${certNumber}`;

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        doc.text(certNumberText, this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 12;

        // "Diberikan kepada:"
        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        doc.text('Diberikan kepada:', this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 10;

        // Student name
        doc.setFontSize(16);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text(certData.studentName, this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 12;

        // Main text - baris 1
        const dateObj = new Date(certData.date || new Date());
        const year = dateObj.getFullYear();
        const month = dateObj.getMonth() + 1;
        const tahunAjaran = month >= 7 ? `${year}/${year + 1}` : `${year - 1}/${year}`;
        const semesterText = certData.semester === '2' ? '2' : '1';

        doc.setFontSize(11);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);

        let mainText = '';
        if (juaraType === 'umum_jenjang') {
            mainText = `Sebagai penghargaan atas keberhasilan mengikuti Ujian Akhir Program Tahfizh tahun ${tahunAjaran}`;
        } else {
            const examTypeText = certData.examCategory === 'Tengah Semester' ? 'Tengah' : 'Akhir';
            mainText = `Sebagai penghargaan atas keberhasilan mengikuti Ujian Tahfizh ${examTypeText} semester ${semesterText} tahun ${tahunAjaran}`;
        }
        doc.text(mainText, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 250 });
        yPos += 7;

        // Achievement text - baris 2
        const peringkat = certData.peringkat || '1';
        let achievementText = '';

        if (juaraType === 'per_halaqah') {
            achievementText = `berhasil Meraih Peringkat ${peringkat} Halaqah ${certData.halaqah} Kelas ${certData.studentClass}`;
        } else if (juaraType === 'per_kelas') {
            achievementText = `berhasil Meraih Peringkat ${peringkat} Kelas ${certData.studentClass}`;
        } else if (juaraType === 'umum_jenjang') {
            achievementText = `berhasil Meraih Peringkat ${peringkat} Tingkat ${lembagaName}`;
        }

        doc.text(achievementText, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 250 });
        yPos += 3;

        // Desain Bar Informasi yang lebih elegan (2 baris)
        const tableY = yPos + 5;
        const tableWidth = 190;
        const tableX = (this.pageWidth - tableWidth) / 2;
        const cellHeight = 15;
        const cellWidth = tableWidth / 3;

        // Background halus untuk area tabel
        doc.setFillColor(248, 249, 250);
        doc.rect(tableX, tableY, tableWidth, cellHeight, 'F');

        // Garis dekoratif (primary color) di atas dan bawah
        const primaryColor = this.templateManager.getColor(null, 'primary');
        const rgb = this.hexToRgb(primaryColor);
        doc.setDrawColor(rgb.r, rgb.g, rgb.b);
        doc.setLineWidth(0.8);
        doc.line(tableX, tableY, tableX + tableWidth, tableY);
        doc.line(tableX, tableY + cellHeight, tableX + tableWidth, tableY + cellHeight);

        // Header Labels (Abu-abu, Kecil)
        doc.setFontSize(9);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(100, 100, 100);
        doc.text('NILAI', tableX + cellWidth / 2, tableY + 5, { align: 'center' });
        doc.text('PREDIKAT', tableX + cellWidth + cellWidth / 2, tableY + 5, { align: 'center' });
        doc.text('TOTAL HAFALAN', tableX + cellWidth * 2 + cellWidth / 2, tableY + 5, { align: 'center' });

        // Nilai / Values (Hitam, Bold, Lebih Besar)
        const predikatValue = certData.score ? this.getPredikat(certData.score) : 'xx';
        const totalHafalanRaw = certData.data?.jumlah_hafalan || certData.totalHafalan || 'xx';
        const totalHafalan = this.formatHafalan(totalHafalanRaw);

        doc.setFontSize(13);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(0, 0, 0);
        doc.text(certData.score ? certData.score.toString() : 'xx', tableX + cellWidth / 2, tableY + 11, { align: 'center' });
        doc.text(predikatValue, tableX + cellWidth + cellWidth / 2, tableY + 11, { align: 'center' });
        doc.text(`${totalHafalan} Juz`, tableX + cellWidth * 2 + cellWidth / 2, tableY + 11, { align: 'center' });

        // Garis pemisah antar kolom (halus)
        doc.setDrawColor(200, 200, 200);
        doc.setLineWidth(0.2);
        doc.line(tableX + cellWidth, tableY + 2, tableX + cellWidth, tableY + cellHeight - 2);
        doc.line(tableX + cellWidth * 2, tableY + 2, tableX + cellWidth * 2, tableY + cellHeight - 2);

        yPos += cellHeight + 12; // Beri jarak lebih ke teks motivasi

        // Motivational text
        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(0, 0, 0);
        const motivText = 'Semoga pencapaian ini menjadi motivasi untuk terus berprestasi dan meningkatkan kualitas Hafalan';
        doc.text(motivText, this.pageWidth / 2, yPos, { align: 'center', maxWidth: 240 });
        yPos += 6;

        doc.text('dan semangat menjaga hafalan. Bertaqwalah kepada Allah Ta\'ala dimanapun berada', this.pageWidth / 2, yPos, { align: 'center' });
        yPos += 6;

        doc.text('baik saat dikeramaian maupun saat seorang diri.', this.pageWidth / 2, yPos, { align: 'center' });

        // Footer - Guru Halaqah + Kepala Sekolah
        // Gunakan guru_halaqah (pembimbing), bukan examiner (penguji)
        // Try multiple sources for guru halaqah name
        const guruHalaqahName = certData.guru_halaqah ||
            certData.data?.guru_halaqah ||
            certData.data?.student_guru_halaqah ||
            certData.halaqah ||
            certData.examiner;
        // Determine lembaga for signature
        const lembagaForSig = certData.lembaga || certData.data?.lembaga || this.detectLembagaFromClass(certData.studentClass) || 'SMPITA';
        this.drawFooter(doc, certData.date, guruHalaqahName, certData.studentClass, 'guru_kepsek', false, lembagaForSig);
    }
  };
}
