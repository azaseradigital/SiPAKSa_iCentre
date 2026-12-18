// Template Manager for Certificate Design
// Handles loading and applying pre-designed templates

class TemplateManager {
    constructor() {
        // Use global cache to avoid multiple fetches
        if (!window._certificateTemplates) {
            window._certificateTemplates = {};
        }
        this.templates = window._certificateTemplates;
        this.currentTemplate = null;
    }

    // Load all available templates
    async loadTemplates() {
        // If already loaded, don't fetch again
        if (Object.keys(this.templates).length > 0) {
            console.log('✅ Using cached templates');
            return this.templates;
        }

        const templateFiles = [
            'classic-blue',
            'elegant-gold',
            'modern-green',
            'islamic-pattern',
            'simple-professional',
            'ornament-frame',
            'royal-purple',
            'ocean-blue',
            'burgundy-red',
            'emerald-green',
            'bronze-brown',
            'professional-blue-white',
            'frame-31355',
            'elegant-gold-frame'
        ];

        for (const templateName of templateFiles) {
            try {
                const response = await fetch(`/cetak/templates/${templateName}.json`);
                const template = await response.json();
                this.templates[templateName] = template;
            } catch (error) {
                console.warn(`Could not load template: ${templateName}`, error);
            }
        }

        console.log('✅ Loaded templates:', Object.keys(this.templates));
        return this.templates;
    }

    // Get template by name
    getTemplate(templateName) {
        return this.templates[templateName] || this.templates['classic-blue'];
    }

    // Set current template
    setCurrentTemplate(templateName) {
        this.currentTemplate = this.getTemplate(templateName);
        return this.currentTemplate;
    }

    // Apply template to jsPDF document
    applyTemplate(doc, template, pageWidth, pageHeight) {
        if (!template) template = this.currentTemplate;
        if (!template) return;

        // Apply border
        this.applyBorder(doc, template.border, pageWidth, pageHeight);

        // Apply ornaments
        if (template.ornaments && template.ornaments.corners) {
            this.applyOrnaments(doc, template.ornaments, pageWidth, pageHeight);
        }

        // Apply background (if needed)
        if (template.background && template.background.type !== 'solid') {
            this.applyBackground(doc, template.background, pageWidth, pageHeight);
        }
    }

    // Apply border styling
    applyBorder(doc, border, pageWidth, pageHeight) {
        // Validate border object
        if (!border || !border.color) {
            console.warn('Border configuration missing or incomplete, skipping border');
            return;
        }

        // Outer border
        const rgb = this.hexToRgb(border.color);
        doc.setDrawColor(rgb.r, rgb.g, rgb.b);
        doc.setLineWidth(border.width || 1);
        doc.rect(10, 10, pageWidth - 20, pageHeight - 20);

        // Inner border
        if (border.innerWidth && border.innerColor) {
            const innerRgb = this.hexToRgb(border.innerColor);
            doc.setDrawColor(innerRgb.r, innerRgb.g, innerRgb.b);
            doc.setLineWidth(border.innerWidth);
            doc.rect(15, 15, pageWidth - 30, pageHeight - 30);
        }
    }

    // Apply corner ornaments
    applyOrnaments(doc, ornaments, pageWidth, pageHeight) {
        if (ornaments.useUnicode) {
            // Use Unicode Islamic ornaments
            this.applyUnicodeOrnaments(doc, ornaments, pageWidth, pageHeight);
        } else if (ornaments.useImage && ornaments.imagePath) {
            // Use image ornaments
            const size = ornaments.imageSize || 30;
            const offset = 10;

            try {
                // Prefix path if relative
                const imgPath = ornaments.imagePath.startsWith('/') ? ornaments.imagePath : `/cetak/${ornaments.imagePath}`;
                
                // Top left
                doc.addImage(imgPath, 'PNG', offset, offset, size, size);
                // Top right (flip horizontal)
                doc.saveGraphicsState();
                if (typeof doc.GState === 'function') {
                    doc.setGState(new doc.GState({ opacity: 1 }));
                }
                const img = new Image();
                img.src = imgPath;
                doc.addImage(imgPath, 'PNG', pageWidth - offset - size, offset, size, size, '', 'NONE', 0);
                doc.restoreGraphicsState();
                
                // Bottom left (flip vertical)
                doc.addImage(imgPath, 'PNG', offset, pageHeight - offset - size, size, size, '', 'NONE', 180);
                // Bottom right (flip both)
                doc.addImage(imgPath, 'PNG', pageWidth - offset - size, pageHeight - offset - size, size, size, '', 'NONE', 180);
            } catch (error) {
                console.warn('Could not load ornament image, using circles instead');
                // Fallback to circles
                this.applyCircleOrnaments(doc, ornaments, pageWidth, pageHeight);
            }
        } else {
            // Use circle ornaments
            this.applyCircleOrnaments(doc, ornaments, pageWidth, pageHeight);
        }
    }

    // Apply Unicode Islamic ornaments (using geometric shapes)
    applyUnicodeOrnaments(doc, ornaments, pageWidth, pageHeight) {
        const rgb = this.hexToRgb(ornaments.cornerColor);
        doc.setDrawColor(rgb.r, rgb.g, rgb.b);
        doc.setFillColor(rgb.r, rgb.g, rgb.b);

        const size = ornaments.ornamentSize || 8;
        const offset = 15;

        // Choose ornament style based on unicodeChar
        const style = ornaments.unicodeChar || 'star';

        // Draw ornaments at each corner
        this.drawIslamicOrnament(doc, offset, offset, size, style, rgb);
        this.drawIslamicOrnament(doc, pageWidth - offset, offset, size, style, rgb);
        this.drawIslamicOrnament(doc, offset, pageHeight - offset, size, style, rgb);
        this.drawIslamicOrnament(doc, pageWidth - offset, pageHeight - offset, size, style, rgb);
    }

    // Draw Islamic geometric ornament
    drawIslamicOrnament(doc, x, y, size, style, rgb) {
        if (style === '۞' || style === 'rub') {
            // Rub el Hizb - octagon with center
            doc.setLineWidth(0.8);
            doc.setDrawColor(rgb.r, rgb.g, rgb.b);
            const points = 8;
            for (let i = 0; i < points; i++) {
                const angle1 = (i * Math.PI * 2) / points;
                const angle2 = ((i + 1) * Math.PI * 2) / points;
                const x1 = x + Math.cos(angle1) * size;
                const y1 = y + Math.sin(angle1) * size;
                const x2 = x + Math.cos(angle2) * size;
                const y2 = y + Math.sin(angle2) * size;
                doc.line(x1, y1, x2, y2);
            }
            doc.setFillColor(rgb.r, rgb.g, rgb.b);
            doc.circle(x, y, size / 3, 'F');
        } else if (style === '﷽' || style === 'bismillah') {
            // Decorative star pattern
            doc.setLineWidth(0.5);
            doc.setDrawColor(rgb.r, rgb.g, rgb.b);
            const points = 8;
            for (let i = 0; i < points; i++) {
                const angle = (i * Math.PI * 2) / points;
                const x1 = x + Math.cos(angle) * size;
                const y1 = y + Math.sin(angle) * size;
                doc.line(x, y, x1, y1);
            }
            doc.setFillColor(rgb.r, rgb.g, rgb.b);
            doc.circle(x, y, size / 4, 'F');
        } else if (style === '☪' || style === 'crescent') {
            // Crescent and star
            doc.setFillColor(rgb.r, rgb.g, rgb.b);
            doc.circle(x - size / 4, y, size / 2, 'F');
            doc.setFillColor(255, 255, 255);
            doc.circle(x, y, size / 2, 'F');
            // Reset color and draw small star
            doc.setFillColor(rgb.r, rgb.g, rgb.b);
            this.drawStar(doc, x + size / 2, y - size / 3, size / 3, 5);
        } else if (style === '✦' || style === 'star4') {
            // Four pointed star
            this.drawStar(doc, x, y, size, 4);
        } else if (style === '❋' || style === 'flower8') {
            // Eight petals flower
            for (let i = 0; i < 8; i++) {
                const angle = (i * Math.PI * 2) / 8;
                const cx = x + Math.cos(angle) * (size / 2);
                const cy = y + Math.sin(angle) * (size / 2);
                doc.circle(cx, cy, size / 4, 'F');
            }
            doc.circle(x, y, size / 3, 'F');
        } else if (style === '✿' || style === 'flower') {
            // Simple flower
            doc.circle(x, y, size / 2, 'F');
            for (let i = 0; i < 6; i++) {
                const angle = (i * Math.PI * 2) / 6;
                const cx = x + Math.cos(angle) * size;
                const cy = y + Math.sin(angle) * size;
                doc.circle(cx, cy, size / 3, 'F');
            }
        } else {
            // Default: simple star
            this.drawStar(doc, x, y, size, 8);
        }
    }

    // Helper: Draw star shape using jsPDF lines API
    drawStar(doc, x, y, size, points) {
        const outerRadius = size;
        const innerRadius = size / 2;

        // Build array of points for the star
        const starPoints = [];
        for (let i = 0; i < points * 2; i++) {
            const angle = (i * Math.PI) / points - Math.PI / 2;
            const radius = i % 2 === 0 ? outerRadius : innerRadius;
            const px = x + Math.cos(angle) * radius;
            const py = y + Math.sin(angle) * radius;
            starPoints.push([px, py]);
        }

        // Draw lines connecting all points
        doc.setLineWidth(0.5);
        for (let i = 0; i < starPoints.length; i++) {
            const [x1, y1] = starPoints[i];
            const [x2, y2] = starPoints[(i + 1) % starPoints.length];
            doc.line(x1, y1, x2, y2);
        }

        // Fill the center
        doc.circle(x, y, innerRadius / 2, 'F');
    }

    // Apply circle ornaments (fallback)
    applyCircleOrnaments(doc, ornaments, pageWidth, pageHeight) {
        const rgb = this.hexToRgb(ornaments.cornerColor);
        doc.setFillColor(rgb.r, rgb.g, rgb.b);

        const size = ornaments.cornerSize;

        // Top left
        doc.circle(15, 15, size, 'F');
        // Top right
        doc.circle(pageWidth - 15, 15, size, 'F');
        // Bottom left
        doc.circle(15, pageHeight - 15, size, 'F');
        // Bottom right
        doc.circle(pageWidth - 15, pageHeight - 15, size, 'F');
    }

    // Apply background (placeholder for future enhancement)
    applyBackground(doc, background, pageWidth, pageHeight) {
        if (background.type === 'image' && background.imagePath) {
            try {
                // Determine opacity
                if (background.opacity && background.opacity < 1) {
                    doc.saveGraphicsState();
                    doc.setGState(new doc.GState({ opacity: background.opacity }));
                }

                // Determine format based on extension
                const imgPath = background.imagePath.startsWith('/') ? background.imagePath : `/cetak/${background.imagePath}`;
                const format = imgPath.toLowerCase().endsWith('.png') ? 'PNG' : 'JPG';
                doc.addImage(imgPath, format, 0, 0, pageWidth, pageHeight);

                // Restore opacity if changed
                if (background.opacity && background.opacity < 1) {
                    doc.restoreGraphicsState();
                }

                console.log('✅ Applied background image:', background.imagePath);
            } catch (error) {
                console.warn('❌ Could not load background image:', error);
            }
        } else {
            // For now, just use solid background
            // Future: Add gradient, pattern support
            console.log('Background type:', background.type);
        }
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

    // Get color from template
    getColor(template, colorType = 'primary') {
        if (!template) template = this.currentTemplate;
        if (!template || !template.colors) return '#667eea';
        return template.colors[colorType] || template.colors.primary;
    }

    // Get all template names for dropdown
    getTemplateNames() {
        return Object.keys(this.templates).map(key => ({
            value: key,
            label: this.templates[key].name,
            description: this.templates[key].description
        }));
    }
}

// Export for use in other files
window.TemplateManager = TemplateManager;
