import React, { useState, useEffect, useRef } from 'react';
import { 
  Plus, 
  Trash2, 
  Edit3, 
  Upload, 
  Save, 
  RefreshCw, 
  Check, 
  Layers, 
  Eye, 
  Palette, 
  Sliders, 
  HelpCircle,
  AlertCircle,
  Sparkles,
  Globe,
  Phone,
  Shield,
  Compass,
  Star,
  Moon,
  Waves,
  Grid,
  Sun,
  Landmark,
  Square,
  Copy,
  User
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { 
  CardTemplateConfig, 
  CardTemplateService,
  BackCardLayout,
  HeaderLayoutConfig,
  IslamicOrnamentConfig, 
  DEFAULT_TEMPLATE_LAYOUT, 
  DEFAULT_TEMPLATE_LAYOUT_CENTERED 
} from '@/services/cardTemplateService';
import { 
  CARD_THEMES, 
  CARD_LAYOUTS, 
  CardColorTheme, 
  CardLayout 
} from '@/utils/studentCardThemes';
import { DynamicCardFront, DynamicCardBack } from '@/components/DynamicCardRenderer';

export const CardTemplateManager: React.FC = () => {
  const { toast } = useToast();
  const [templates, setTemplates] = useState<CardTemplateConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // Form State for Template
  const [editingTemplate, setEditingTemplate] = useState<CardTemplateConfig>({
    name: '',
    description: '',
    backgroundUrl: '',
    accentColor: '#2d6a4f',
    primaryTextColor: '#1b4332',
    secondaryTextColor: '#40916c',
    layout: { ...DEFAULT_TEMPLATE_LAYOUT },
    isActive: true
  });

  const [previewSide, setPreviewSide] = useState<'front' | 'back'>('front');
  const [previewZoom, setPreviewZoom] = useState<number>(1.1);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Subscribe to templates
  useEffect(() => {
    setLoading(true);
    const unsubscribe = CardTemplateService.subscribeToTemplates((data) => {
      setTemplates(data);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const [activeLayoutTab, setActiveLayoutTab] = useState<'front' | 'back'>('front');
  const [activeCardSide, setActiveCardSide] = useState<'front' | 'back'>('front');
  const [activeOrnamentTab, setActiveOrnamentTab] = useState<'header-block' | 'footer-block' | 'pattern' | 'corner' | 'watermark' | 'wave' | 'frame'>('header-block');

  const [saveAsModalOpen, setSaveAsModalOpen] = useState(false);
  const [saveAsName, setSaveAsName] = useState('');
  const [originalTemplateName, setOriginalTemplateName] = useState('');

  const [duplicateModalOpen, setDuplicateModalOpen] = useState(false);
  const [duplicateTemplate, setDuplicateTemplate] = useState<CardTemplateConfig | null>(null);
  const [duplicateName, setDuplicateName] = useState('');

  const handleOpenAddDialog = () => {
    setEditingTemplate({
      name: '',
      description: '',
      backgroundUrl: '',
      accentColor: '#2d6a4f',
      primaryTextColor: '#1b4332',
      secondaryTextColor: '#40916c',
      layout: { 
        ...DEFAULT_TEMPLATE_LAYOUT,
        back: {
          header: { x: 58, y: 8, right: 14, textAlign: 'left' },
          rules: { x: 16, y: 46, right: 90, fontSize: 5.6 },
          verifyBadge: { x: 236, y: 44, w: 68, h: 72, show: true }
        }
      },
      isActive: true
    });
    setOriginalTemplateName('');
    setActiveLayoutTab('front');
    setPreviewSide('front');
    setIsDialogOpen(true);
  };

  const handleOpenEditDialog = (template: CardTemplateConfig) => {
    setEditingTemplate({
      ...template,
      layout: {
        ...DEFAULT_TEMPLATE_LAYOUT,
        ...(template.layout || {}),
        back: {
          header: { x: 58, y: 8, right: 14, textAlign: 'left' },
          rules: { x: 16, y: 46, right: 90, fontSize: 5.6 },
          verifyBadge: { x: 236, y: 44, w: 68, h: 72, show: true },
          ...(template.layout?.back || {})
        }
      }
    });
    setOriginalTemplateName(template.name || '');
    setActiveLayoutTab('front');
    setPreviewSide('front');
    setIsDialogOpen(true);
  };

  // Image Upload and Compression
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast({
        title: 'Format tidak didukung',
        description: 'Harap unggah file gambar (PNG, JPG, JPEG).',
        variant: 'destructive'
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Resize canvas to optimal ID Card resolution (1012x638 or 800px max)
        const canvas = document.createElement('canvas');
        const maxW = 1000;
        const scale = img.width > maxW ? maxW / img.width : 1;
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          // Export compressed JPEG/PNG
          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.85);
          setEditingTemplate(prev => ({
            ...prev,
            backgroundUrl: compressedBase64
          }));
          toast({
            title: 'Gambar Berhasil Dimuat',
            description: 'Gambar latar template siap digunakan.'
          });
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!editingTemplate.name.trim()) {
      toast({
        title: 'Nama Template Wajib Diisi',
        description: 'Berikan nama untuk template kartu ini.',
        variant: 'destructive'
      });
      return;
    }

    try {
      setIsSaving(true);
      await CardTemplateService.saveTemplate({
        ...editingTemplate,
        backgroundUrl: editingTemplate.backgroundUrl || ''
      });
      toast({
        title: 'Template Tersimpan',
        description: `Template "${editingTemplate.name}" berhasil disimpan dan siap digunakan.`
      });
      setIsDialogOpen(false);
    } catch (error) {
      console.error("Error saving card template:", error);
      toast({
        title: 'Gagal Menyimpan',
        description: 'Terjadi kesalahan saat menyimpan template ke Firestore.',
        variant: 'destructive'
      });
    } finally {
      setIsSaving(false);
    }
  };

  const openSaveAsModal = () => {
    let initialName = editingTemplate.name.trim();
    if (!initialName || initialName === originalTemplateName) {
      initialName = `${originalTemplateName} (Baru)`;
    }
    setSaveAsName(initialName);
    setSaveAsModalOpen(true);
  };

  const handleConfirmSaveAs = async () => {
    if (!saveAsName.trim()) {
      toast({
        title: 'Nama Template Wajib Diisi',
        description: 'Berikan nama untuk template kartu baru ini.',
        variant: 'destructive'
      });
      return;
    }

    try {
      setIsSaving(true);
      // Remove id so CardTemplateService generates a brand new document (Save As / Copy)
      const { id, ...newTemplateData } = editingTemplate;
      await CardTemplateService.saveTemplate({
        ...newTemplateData,
        name: saveAsName.trim(),
        backgroundUrl: editingTemplate.backgroundUrl || ''
      });
      toast({
        title: 'Template Baru Tersimpan!',
        description: `Template "${saveAsName.trim()}" berhasil dibuat dan ditambahkan ke daftar template.`
      });
      setSaveAsModalOpen(false);
      setIsDialogOpen(false);
    } catch (error) {
      console.error("Error saving as new card template:", error);
      toast({
        title: 'Gagal Menyimpan',
        description: 'Terjadi kesalahan saat membuat template baru.',
        variant: 'destructive'
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleOpenDuplicateDialog = (tpl: CardTemplateConfig) => {
    setDuplicateTemplate(tpl);
    setDuplicateName(`${tpl.name} (Salinan)`);
    setDuplicateModalOpen(true);
  };

  const handleConfirmDuplicate = async () => {
    if (!duplicateTemplate || !duplicateName.trim()) return;

    try {
      setIsSaving(true);
      const { id, ...copiedData } = duplicateTemplate;
      await CardTemplateService.saveTemplate({
        ...copiedData,
        name: duplicateName.trim(),
        backgroundUrl: duplicateTemplate.backgroundUrl || ''
      });
      toast({
        title: 'Template Berhasil Disalin',
        description: `Template "${duplicateName.trim()}" berhasil ditambahkan ke daftar template.`
      });
      setDuplicateModalOpen(false);
      setDuplicateTemplate(null);
    } catch (error) {
      console.error("Error duplicating template:", error);
      toast({
        title: 'Gagal Duplikasi',
        description: 'Terjadi kesalahan saat menduplikasi template.',
        variant: 'destructive'
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await CardTemplateService.deleteTemplate(id);
      toast({
        title: 'Template Dihapus',
        description: 'Template kartu berhasil dihapus.'
      });
      setDeleteConfirmId(null);
    } catch (error) {
      console.error("Error deleting card template:", error);
      toast({
        title: 'Gagal Menghapus',
        description: 'Terjadi kesalahan saat menghapus template.',
        variant: 'destructive'
      });
    }
  };

  const handleCustomizeBuiltIn = (templateType: 'classic' | 'classic2' | 'classic3' | 'classic4') => {
    let baseConfig: CardTemplateConfig;
    if (templateType === 'classic2') {
      baseConfig = {
        name: '🌊 Gelombang Biru (Kustom)',
        description: 'Kustomisasi tata letak template Gelombang Biru resmi',
        backgroundUrl: '/kartu-santri2-template.png',
        accentColor: '#0284c7',
        primaryTextColor: '#0369a1',
        secondaryTextColor: '#0284c7',
        isActive: true,
        layout: {
          logo: { x: 14, y: 8, w: 38, h: 38, show: true },
          header: { 
            x: 60, 
            y: 10, 
            right: 14, 
            textAlign: 'left', 
            fontFamily: 'Cinzel',
            institutionFontSize: 9.5,
            subtitleFontSize: 5.5,
            locationFontSize: 5.2,
            lineSpacing: 1.5,
            colorSubtitle: '#ffffff',
            colorInstitution: '#ffffff',
            colorLocation: '#bae6fd'
          },
          qr: { 
            x: 18, 
            y: 62, 
            w: 68, 
            h: 68, 
            useBorder: true, 
            borderColor: '#0284c7',
            borderWidth: 1.5,
            borderRadius: 7,
            show: true 
          },
          info: { 
            x: 98, 
            y: 58, 
            right: 14, 
            textAlign: 'left',
            fontFamily: 'Inter',
            nameFontSize: 9.5,
            labelFontSize: 5.2,
            valueFontSize: 6.5,
            rowSpacing: 3,
            colorName: '#0369a1',
            colorLabel: '#0284c7',
            colorValue: '#0369a1',
            colorDivider: '#0284c7',
            nameUppercase: true,
            dividerSpacing: 3.5
          },
          footer: { 
            y: 184, 
            h: 18, 
            bottom: 5,
            left: 14,
            right: 14,
            fontSize: 5.2,
            useBgColor: false, 
            textColor: '#ffffff', 
            iconColor: '#ffffff',
            show: true 
          },
          back: {
            header: {
              x: 64,
              y: 8,
              right: 16,
              textAlign: 'left',
              fontFamily: 'Cinzel',
              institutionFontSize: 8.5,
              subtitleFontSize: 5.2,
              lineSpacing: 1.5,
              colorInstitution: '#ffffff',
              colorSubtitle: '#0369a1'
            },
            rules: {
              x: 16,
              y: 46,
              right: 90,
              fontSize: 5.6,
              lineSpacing: 3.5
            },
            verifyBadge: {
              x: 236,
              y: 44,
              w: 68,
              h: 72,
              show: true
            }
          }
        }
      };
    } else if (templateType === 'classic3') {
      baseConfig = {
        name: '🍃 Gelombang Hijau (Kustom)',
        description: 'Kustomisasi tata letak template Gelombang Hijau resmi',
        backgroundUrl: '/kartu-santri3-template.png',
        accentColor: '#0d9488',
        primaryTextColor: '#115e59',
        secondaryTextColor: '#0d9488',
        isActive: true,
        layout: {
          logo: { x: 14, y: 8, w: 38, h: 38, show: true },
          header: { 
            x: 60, 
            y: 10, 
            right: 14, 
            textAlign: 'left', 
            fontFamily: 'Cinzel',
            colorSubtitle: '#ffffff', 
            colorInstitution: '#ffffff', 
            colorLocation: '#99f6e4' 
          },
          qr: { x: 18, y: 62, w: 68, h: 68, useBorder: true, borderColor: '#0d9488', borderWidth: 1.5, borderRadius: 7 },
          info: { x: 98, y: 58, right: 14, colorName: '#115e59', colorLabel: '#0d9488', colorValue: '#115e59', colorDivider: '#0d9488', nameUppercase: true, dividerSpacing: 3.5 },
          footer: { y: 184, h: 18, useBgColor: false, textColor: '#ffffff', iconColor: '#ffffff', bottom: 5, left: 14, right: 14 }
        }
      };
    } else if (templateType === 'classic4') {
      baseConfig = {
        name: '💙 Biru Modern (Kustom)',
        description: 'Kustomisasi tata letak template Biru Modern resmi',
        backgroundUrl: '/kartu-santri4-template.png',
        accentColor: '#4f46e5',
        primaryTextColor: '#3730a3',
        secondaryTextColor: '#4f46e5',
        isActive: true,
        layout: {
          logo: { x: 14, y: 8, w: 38, h: 38, show: true },
          header: { 
            x: 60, 
            y: 10, 
            right: 14, 
            textAlign: 'left', 
            fontFamily: 'Cinzel',
            colorSubtitle: '#ffffff', 
            colorInstitution: '#ffffff', 
            colorLocation: '#c7d2fe' 
          },
          qr: { x: 18, y: 62, w: 68, h: 68, useBorder: true, borderColor: '#4f46e5', borderWidth: 1.5, borderRadius: 7 },
          info: { x: 98, y: 58, right: 14, colorName: '#3730a3', colorLabel: '#4f46e5', colorValue: '#3730a3', colorDivider: '#4f46e5', nameUppercase: true, dividerSpacing: 3.5 },
          footer: { y: 184, h: 18, useBgColor: false, textColor: '#ffffff', iconColor: '#ffffff', bottom: 2, left: 14, right: 14 }
        }
      };
    } else {
      baseConfig = {
        name: '🌿 Ornamen Hijau (Kustom)',
        description: 'Kustomisasi tata letak template Ornamen Hijau resmi',
        backgroundUrl: '/kartu-santri.png',
        accentColor: '#2d6a4f',
        primaryTextColor: '#1b4332',
        secondaryTextColor: '#40916c',
        isActive: true,
        layout: JSON.parse(JSON.stringify(DEFAULT_TEMPLATE_LAYOUT))
      };
    }

    setEditingTemplate(baseConfig);
    setActiveLayoutTab('front');
    setPreviewSide('front');
    setIsDialogOpen(true);
  };

  const [selectedLayoutId, setSelectedLayoutId] = useState<CardLayout | null>('modern-wave');
  const [selectedThemeId, setSelectedThemeId] = useState<CardColorTheme | null>('emerald-gold');

  const applyLayoutPreset = (layoutId: CardLayout) => {
    setSelectedLayoutId(layoutId);
    if (layoutId === 'modern-wave') {
      // Modern Wave (QR Kanan)
      setEditingTemplate(prev => ({
        ...prev,
        layout: {
          ...prev.layout,
          logo: { x: 14, y: 10, w: 38, h: 38, show: true },
          header: { 
            ...(prev.layout.header || {}),
            x: 58, 
            y: 8, 
            right: 14, 
            textAlign: 'left',
            fontFamily: 'Cinzel',
            institutionFontSize: 9.5,
            subtitleFontSize: 5.5,
            locationFontSize: 5.2,
            lineSpacing: 1.5
          },
          qr: { 
            ...(prev.layout.qr || {}),
            x: 236, 
            y: 50, 
            w: 64, 
            h: 64, 
            show: true, 
            useBorder: true, 
            borderWidth: 1.5, 
            borderRadius: 7 
          },
          info: { 
            ...(prev.layout.info || {}),
            x: 20, 
            y: 52, 
            right: 96, 
            textAlign: 'left',
            nameFont: 'Inter',
            nameFontSize: 9.5,
            labelFontSize: 5.2,
            valueFontSize: 8.5,
            rowSpacing: 3,
            dividerSpacing: 3.5,
            nameUppercase: true
          }
        }
      }));
    } else if (layoutId === 'classic-ribbon') {
      // Classic Ribbon (QR Kiri)
      setEditingTemplate(prev => ({
        ...prev,
        layout: {
          ...prev.layout,
          logo: { x: 14, y: 10, w: 38, h: 38, show: true },
          header: { 
            ...(prev.layout.header || {}),
            x: 58, 
            y: 8, 
            right: 14, 
            textAlign: 'left',
            fontFamily: 'Cinzel',
            institutionFontSize: 9.5,
            subtitleFontSize: 5.5,
            locationFontSize: 5.2,
            lineSpacing: 1.5
          },
          qr: { 
            ...(prev.layout.qr || {}),
            x: 16, 
            y: 50, 
            w: 64, 
            h: 64, 
            show: true, 
            useBorder: true, 
            borderWidth: 1.5, 
            borderRadius: 7 
          },
          info: { 
            ...(prev.layout.info || {}),
            x: 92, 
            y: 52, 
            right: 14, 
            textAlign: 'left',
            nameFont: 'Inter',
            nameFontSize: 9.5,
            labelFontSize: 5.2,
            valueFontSize: 8.5,
            rowSpacing: 3,
            dividerSpacing: 3.5,
            nameUppercase: true
          }
        }
      }));
    } else if (layoutId === 'executive-banner') {
      // Executive Banner (Header Penuh)
      setEditingTemplate(prev => ({
        ...prev,
        layout: {
          ...prev.layout,
          logo: { x: 14, y: 8, w: 34, h: 34, show: true },
          header: { 
            ...(prev.layout.header || {}),
            x: 14, 
            y: 8, 
            right: 14, 
            textAlign: 'center',
            fontFamily: 'Cinzel',
            institutionFontSize: 9.5,
            subtitleFontSize: 5.5,
            locationFontSize: 5.2,
            lineSpacing: 1.5
          },
          qr: { 
            ...(prev.layout.qr || {}),
            x: 236, 
            y: 52, 
            w: 64, 
            h: 64, 
            show: true, 
            useBorder: true, 
            borderWidth: 1.5, 
            borderRadius: 7 
          },
          info: { 
            ...(prev.layout.info || {}),
            x: 20, 
            y: 54, 
            right: 96, 
            textAlign: 'left',
            nameFont: 'Inter',
            nameFontSize: 9.5,
            labelFontSize: 5.2,
            valueFontSize: 8.5,
            rowSpacing: 3,
            dividerSpacing: 3.5,
            nameUppercase: true
          }
        }
      }));
    }
    toast({
      title: 'Tata Letak Diterapkan',
      description: `Layout ${CARD_LAYOUTS.find(l => l.id === layoutId)?.name || layoutId} berhasil diterapkan.`
    });
  };

  const applyThemeColorPreset = (themeId: CardColorTheme) => {
    setSelectedThemeId(themeId);
    const theme = CARD_THEMES[themeId];
    if (!theme) return;

    const isBackSide = activeCardSide === 'back';
    const isSync = editingTemplate.layout.back?.syncWithFront !== false;

    setEditingTemplate(prev => {
      if (isBackSide && !isSync) {
        // Apply strictly to BACK card
        return {
          ...prev,
          layout: {
            ...prev.layout,
            back: {
              ...(prev.layout.back || ({} as BackCardLayout)),
              accentColor: theme.accent,
              accentLightColor: theme.accentLight,
              primaryTextColor: theme.primary,
              secondaryTextColor: theme.textMuted,
              header: {
                ...(prev.layout.back?.header || {}),
                colorInstitution: theme.primaryDeep,
                colorSubtitle: theme.primary,
                blockBgColor: theme.primary,
                blockBorderColor: theme.accent
              },
              rules: {
                ...(prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 }),
                textColor: theme.text,
                iconColor: theme.primary
              },
              verifyBadge: {
                ...(prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true }),
                bgColor: theme.primary,
                borderColor: theme.accent
              },
              footer: {
                ...(prev.layout.back?.footer || {}),
                bgColor: theme.primary,
                colorLabel: '#ffffff',
                colorValue: '#ffffff',
                colorIcon: theme.accentLight
              },
              ornament: {
                ...(prev.layout.back?.ornament || prev.layout.ornament || {}),
                enableVectorOrnaments: true,
                waveColor1: theme.primary,
                waveColor2: theme.accent,
                waveRibbonColor: theme.accentLight,
                patternColor: theme.accent,
                cornerColor: theme.accent,
                watermarkColor: theme.accent,
                frameColor: theme.accent
              }
            }
          }
        } as CardTemplateConfig;
      }

      // Apply to FRONT card (and sync back if syncWithFront is active)
      return {
        ...prev,
        accentColor: theme.accent,
        accentLightColor: theme.accentLight,
        primaryTextColor: theme.primary,
        secondaryTextColor: theme.textMuted,
        layout: {
          ...prev.layout,
          header: {
            ...(prev.layout.header || {}),
            colorInstitution: theme.primaryDeep,
            colorSubtitle: theme.primary,
            colorLocation: theme.textMuted,
            blockBgColor: theme.primary,
            blockBorderColor: theme.accent
          },
          info: {
            ...(prev.layout.info || {}),
            colorName: theme.primaryDeep,
            colorLabel: theme.textMuted,
            colorValue: theme.text,
            colorDivider: theme.accent
          },
          qr: {
            ...(prev.layout.qr || {}),
            borderColor: theme.accent
          },
          footer: {
            ...(prev.layout.footer || {}),
            bgColor: theme.primary,
            textColor: '#ffffff',
            iconColor: theme.accentLight
          },
          back: {
            ...(prev.layout.back || ({} as BackCardLayout)),
            rules: {
              ...(prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 }),
              textColor: theme.text,
              iconColor: theme.primary
            },
            verifyBadge: {
              ...(prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true }),
              bgColor: theme.primary,
              borderColor: theme.accent
            },
            header: {
              ...(prev.layout.back?.header || prev.layout.header),
              colorInstitution: theme.primaryDeep,
              colorSubtitle: theme.primary,
              blockBgColor: theme.primary,
              blockBorderColor: theme.accent
            },
            logo: prev.layout.back?.logo || prev.layout.logo
          },
          ornament: {
            ...(prev.layout.ornament || {}),
            enableVectorOrnaments: true,
            waveColor1: theme.primary,
            waveColor2: theme.accent,
            waveRibbonColor: theme.accentLight,
            patternColor: theme.accent,
            cornerColor: theme.accent,
            watermarkColor: theme.accent,
            frameColor: theme.accent
          }
        }
      } as CardTemplateConfig;
    });

    toast({
      title: `Tema ${theme.name} Diterapkan ${isBackSide && !isSync ? '(Khusus Sisi Belakang)' : ''}`,
      description: theme.description
    });
  };

  const applyPreset = (presetType: 'left' | 'center') => {
    if (presetType === 'left') {
      applyLayoutPreset('modern-wave');
    } else {
      applyLayoutPreset('executive-banner');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <Card className="border-none shadow-sm bg-gradient-to-r from-emerald-700 via-teal-700 to-cyan-800 text-white rounded-2xl overflow-hidden">
        <CardContent className="p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 backdrop-blur-md text-xs font-semibold tracking-wider uppercase mb-2 text-emerald-200">
              <Layers className="w-3.5 h-3.5" />
              Template Kartu Mandiri
            </div>
            <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">Manajemen Template Kartu Santri</h2>
            <p className="text-emerald-100 text-sm md:text-base max-w-2xl">
              Tambah, sesuaikan tata letak (layout), dan simpan template kartu santri sendiri tanpa coding. Template bawaan sistem juga dapat disalin dan diedit posisinya secara bebas.
            </p>
          </div>
          <Button 
            onClick={handleOpenAddDialog}
            size="lg"
            className="bg-white dark:bg-card hover:bg-emerald-50 dark:hover:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 font-bold shadow-lg gap-2 shrink-0 rounded-xl"
          >
            <Plus className="w-5 h-5" />
            Tambah Template Baru
          </Button>
        </CardContent>
      </Card>

      {/* Built-in Templates Info */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-400" />
            Template Bawaan Sistem (Bisa Disalin &amp; Diedit Tata Letaknya)
          </h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { id: 'classic' as const, name: '🌿 Ornamen Hijau', desc: 'Desain ornamen klasik hijau resmi', color: 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30', btnColor: 'text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40' },
            { id: 'classic2' as const, name: '🌊 Gelombang Biru', desc: 'Desain gelombang biru laut dinamis', color: 'border-sky-200 dark:border-sky-800 bg-sky-50/50 dark:bg-sky-950/30', btnColor: 'text-sky-700 dark:text-sky-300 hover:bg-sky-100 dark:hover:bg-sky-900/40' },
            { id: 'classic3' as const, name: '🍃 Gelombang Hijau', desc: 'Desain gelombang tosca modern', color: 'border-teal-200 dark:border-teal-800 bg-teal-50/50 dark:bg-teal-950/30', btnColor: 'text-teal-700 dark:text-teal-300 hover:bg-teal-100 dark:hover:bg-teal-900/40' },
            { id: 'classic4' as const, name: '💙 Biru Modern', desc: 'Desain minimalis biru elegan', color: 'border-indigo-200 dark:border-indigo-800 bg-indigo-50/50 dark:bg-indigo-950/30', btnColor: 'text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/40' }
          ].map((item, idx) => (
            <div key={idx} className={`p-4 rounded-xl border ${item.color} flex flex-col justify-between gap-3 shadow-sm hover:shadow transition-shadow`}>
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wider">Bawaan Sistem</span>
                  <span className="text-[10px] bg-white dark:bg-card border border-slate-200 dark:border-border px-1.5 py-0.5 rounded font-bold text-slate-600 dark:text-slate-300">Aktif</span>
                </div>
                <span className="font-bold text-slate-800 dark:text-slate-100 text-sm block">{item.name}</span>
                <p className="text-xs text-slate-600 dark:text-slate-300">{item.desc}</p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => handleCustomizeBuiltIn(item.id)}
                className={`w-full bg-white dark:bg-card border-slate-200 dark:border-border font-bold text-xs gap-1.5 shadow-none ${item.btnColor}`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                Sesuaikan / Edit Layout
              </Button>
            </div>
          ))}
        </div>
      </div>

      {/* Custom Templates Grid */}
      <Card className="rounded-2xl border-slate-200 dark:border-border shadow-sm overflow-hidden">
        <CardHeader className="bg-slate-50/80 dark:bg-muted/50 border-b border-slate-100 dark:border-border p-5">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Palette className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                Template Custom Admin ({templates.length})
              </CardTitle>
              <CardDescription>
                Daftar template kartu yang dibuat dan diunggah langsung oleh admin
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-6">
          {loading ? (
            <div className="py-12 text-center text-slate-600 dark:text-slate-300 space-y-3">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto text-emerald-700 dark:text-emerald-400" />
              <p className="text-sm font-medium">Memuat template kartu...</p>
            </div>
          ) : templates.length === 0 ? (
            <div className="py-16 text-center border-2 border-dashed border-slate-200 dark:border-border rounded-2xl p-6 bg-slate-50/50 dark:bg-muted/50 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto shadow-inner">
                <Layers className="w-8 h-8" />
              </div>
              <div className="space-y-1 max-w-md mx-auto">
                <h3 className="font-bold text-slate-800 dark:text-slate-100 text-lg">Belum Ada Template Custom</h3>
                <p className="text-slate-600 dark:text-slate-300 text-sm">
                  Anda belum menambahkan template mandiri. Klik tombol di bawah untuk mengunggah desain kartu santri Anda sendiri.
                </p>
              </div>
              <Button 
                onClick={handleOpenAddDialog}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold gap-2 rounded-xl"
              >
                <Plus className="w-4 h-4" />
                Tambah Template Pertama
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {templates.map((tpl) => (
                <div 
                  key={tpl.id}
                  className="rounded-2xl border border-slate-200 dark:border-border overflow-hidden bg-white dark:bg-card shadow-sm hover:shadow-md transition-all flex flex-col justify-between group"
                >
                  {/* Card Mini Preview */}
                  <div className="p-4 bg-slate-100 dark:bg-muted flex items-center justify-center border-b border-slate-100 dark:border-border overflow-hidden relative">
                    <div className="transform scale-[0.75] origin-center -my-3 shadow-md rounded-lg overflow-hidden">
                      <DynamicCardFront 
                        config={tpl}
                        studentName="AHMAD FAUZAN"
                        nisOrCode="2026001"
                        nisLabel="NISN"
                        idSantri="25.02.0001"
                        classNameLabel="VII-A"
                        tingkat="SMPITA"
                        academicYear="2026/2027"
                      />
                    </div>
                  </div>

                  {/* Card Info & Actions */}
                  <div className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-slate-800 dark:text-slate-100 text-base">{tpl.name}</h4>
                        {tpl.description && (
                          <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1">{tpl.description}</p>
                        )}
                      </div>
                      <div 
                        className="w-5 h-5 rounded-full border border-white shadow-sm shrink-0"
                        style={{ backgroundColor: tpl.accentColor }}
                        title={`Aksen: ${tpl.accentColor}`}
                      />
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-border">
                      <span className="text-xs font-semibold px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 rounded-full border border-emerald-200 dark:border-emerald-800">
                        Siap Digunakan
                      </span>
                      <div className="flex items-center gap-1">
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleOpenDuplicateDialog(tpl)}
                          className="text-slate-600 dark:text-slate-300 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 h-8 px-2 rounded-lg text-xs font-semibold gap-1"
                          title="Duplikasi template ini sebagai template baru"
                        >
                          <Copy className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                          Salin
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => handleOpenEditDialog(tpl)}
                          className="text-slate-600 dark:text-slate-300 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 h-8 px-2.5 rounded-lg text-xs font-semibold gap-1"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </Button>
                        <Button 
                          variant="ghost" 
                          size="sm"
                          onClick={() => setDeleteConfirmId(tpl.id || null)}
                          className="text-slate-600 dark:text-slate-300 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 h-8 px-2.5 rounded-lg text-xs font-semibold"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Template Editor Modal */}
      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-6xl xl:max-w-7xl w-[96vw] h-[92vh] max-h-[92vh] flex flex-col p-0 rounded-2xl bg-slate-100 dark:bg-muted overflow-hidden shadow-2xl">
          <DialogHeader className="p-4 px-6 bg-muted text-foreground shrink-0 border-b border-border">
            <DialogTitle className="text-lg font-bold flex items-center gap-2 text-foreground">
              <Layers className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              {editingTemplate.id ? 'Edit Template Kartu' : 'Tambah Template Kartu Baru'}
            </DialogTitle>
            <DialogDescription className="text-muted-foreground text-xs">
              Sesuaikan letak logo, kop, font, jarak, dan warna. Preview di sebelah kanan selalu diam dan langsung terupdate seketika.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-border">
            {/* Left Column: Form & Controls (7 Cols - Scrollable Independently) */}
            <div className="lg:col-span-7 xl:col-span-7 h-full overflow-y-auto p-4 sm:p-5 space-y-4 bg-white dark:bg-card">
              {/* Basic Info */}
              <div className="space-y-4 bg-white dark:bg-card p-4 rounded-xl border border-slate-200 dark:border-border">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Palette className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  1. Informasi &amp; Gambar Background
                </h4>

                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Nama Template *</Label>
                  <Input 
                    placeholder="Contoh: Template Hijau Emas Wisuda 2026"
                    value={editingTemplate.name}
                    onChange={(e) => setEditingTemplate(prev => ({ ...prev, name: e.target.value }))}
                    className="rounded-lg h-9"
                  />
                </div>

                {/* Background Image Upload */}
                <div className="space-y-2">
                  <Label className="text-xs font-semibold text-slate-700 dark:text-slate-200">Gambar Latar Template (PNG / JPG) *</Label>
                  <div className="flex items-center gap-3">
                    <input 
                      type="file" 
                      ref={fileInputRef}
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                    <Button 
                      type="button" 
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      className="gap-2 rounded-lg h-9 text-xs font-semibold border-dashed border-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200"
                    >
                      <Upload className="w-4 h-4" />
                      {editingTemplate.backgroundUrl ? 'Ganti Gambar Latar' : 'Pilih Gambar Template'}
                    </Button>
                    {editingTemplate.backgroundUrl && (
                      <span className="text-xs text-emerald-700 dark:text-emerald-300 font-medium flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Gambar siap
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    Rekomendasi rasio: <strong>863 x 543 px</strong> (standar ID Card ID-1). Gambar otomatis dioptimasi.
                  </p>
                </div>

                {/* Color Schemes */}
                <div className="grid grid-cols-3 gap-3 pt-2">
                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block">Warna Aksen</Label>
                    <div className="flex items-center gap-2">
                      <input 
                        type="color" 
                        value={editingTemplate.accentColor}
                        onChange={(e) => setEditingTemplate(prev => ({ ...prev, accentColor: e.target.value }))}
                        className="w-7 h-7 rounded border cursor-pointer p-0"
                      />
                      <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300">{editingTemplate.accentColor}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block">Teks Utama</Label>
                    <div className="flex items-center gap-2">
                      <input 
                        type="color" 
                        value={editingTemplate.primaryTextColor}
                        onChange={(e) => setEditingTemplate(prev => ({ ...prev, primaryTextColor: e.target.value }))}
                        className="w-7 h-7 rounded border cursor-pointer p-0"
                      />
                      <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300">{editingTemplate.primaryTextColor}</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block">Teks Sekunder</Label>
                    <div className="flex items-center gap-2">
                      <input 
                        type="color" 
                        value={editingTemplate.secondaryTextColor}
                        onChange={(e) => setEditingTemplate(prev => ({ ...prev, secondaryTextColor: e.target.value }))}
                        className="w-7 h-7 rounded border cursor-pointer p-0"
                      />
                      <span className="text-[11px] font-mono text-slate-600 dark:text-slate-300">{editingTemplate.secondaryTextColor}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* TATA LETAK (LAYOUT) PRESETS */}
              <div className="bg-white dark:bg-card p-4 rounded-xl border border-slate-200 dark:border-border space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                    TATA LETAK (LAYOUT):
                  </h4>
                  <span className="text-[11px] text-slate-600 dark:text-slate-300">Pilih tata letak cepat</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {CARD_LAYOUTS.map((layout) => {
                    const isSelected = selectedLayoutId === layout.id;
                    return (
                      <button
                        key={layout.id}
                        type="button"
                        onClick={() => applyLayoutPreset(layout.id)}
                        className={`px-3 py-2.5 text-xs font-bold rounded-lg border text-center transition-all ${
                          isSelected
                            ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                            : 'bg-white dark:bg-card text-slate-700 dark:text-slate-200 border-slate-200 dark:border-border hover:bg-slate-50 dark:hover:bg-muted/50'
                        }`}
                      >
                        {layout.name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* SISI KARTU SWITCHER: DEPAN vs BELAKANG */}
              <div className="bg-muted p-3 rounded-xl text-foreground border border-border shadow-sm flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Pengaturan Sisi Kartu:</span>
                  <div className="flex items-center bg-background p-1 rounded-lg border border-border">
                    <button
                      type="button"
                      onClick={() => { setActiveCardSide('front'); setPreviewSide('front'); }}
                      className={`px-3 py-1 text-xs font-bold rounded-md transition-all flex items-center gap-1.5 ${
                        activeCardSide === 'front'
                          ? 'bg-emerald-600 text-white shadow-sm ring-1 ring-emerald-400'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      🎴 Sisi Depan
                    </button>
                    <button
                      type="button"
                      onClick={() => { setActiveCardSide('back'); setPreviewSide('back'); }}
                      className={`px-3 py-1 text-xs font-bold rounded-md transition-all flex items-center gap-1.5 ${
                        activeCardSide === 'back'
                          ? 'bg-emerald-600 text-white shadow-sm ring-1 ring-emerald-400'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      🔄 Sisi Belakang
                    </button>
                  </div>
                </div>

                {activeCardSide === 'back' && (
                  <div className="flex items-center gap-2 bg-background px-3 py-1.5 rounded-lg border border-border">
                    <span className="text-[11px] text-muted-foreground font-medium">Sinkron dengan Depan:</span>
                    <button
                      type="button"
                      onClick={() => {
                        const newSync = !(editingTemplate.layout.back?.syncWithFront !== false);
                        setEditingTemplate(prev => ({
                          ...prev,
                          layout: {
                            ...prev.layout,
                            back: {
                              ...(prev.layout.back || ({} as BackCardLayout)),
                              syncWithFront: newSync,
                              ...(!newSync ? {
                                accentColor: prev.accentColor || '#2d6a4f',
                                accentLightColor: prev.accentLightColor || '#fde047',
                                primaryTextColor: prev.primaryTextColor || '#1b4332',
                                secondaryTextColor: prev.secondaryTextColor || '#40916c',
                                ornament: { ...(prev.layout.ornament || {}) }
                              } : {})
                            }
                          }
                        }));
                      }}
                      className={`px-2.5 py-1 text-[11px] font-bold rounded-md border transition-all ${
                        editingTemplate.layout.back?.syncWithFront !== false
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-sm'
                          : 'bg-amber-500 text-slate-950 border-amber-400 font-extrabold shadow-sm'
                      }`}
                    >
                      {editingTemplate.layout.back?.syncWithFront !== false ? '🔗 Sinkron Sisi Depan' : '🔀 Atur Terpisah (Mandiri)'}
                    </button>
                  </div>
                )}
              </div>

              {/* 10 VARIASI WARNA TEMA PRESETS */}
              <div className="bg-white dark:bg-card p-4 rounded-xl border border-slate-200 dark:border-border space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                    <Palette className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                    10 VARIASI WARNA TEMA {activeCardSide === 'back' && editingTemplate.layout.back?.syncWithFront === false ? '(SISI BELAKANG)' : '(SISI DEPAN)'}:
                  </h4>
                  <span className="text-[11px] text-slate-600 dark:text-slate-300 italic">
                    {selectedThemeId ? CARD_THEMES[selectedThemeId]?.description : 'Pilih palet warna instan'}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {Object.values(CARD_THEMES).map((theme) => {
                    const isSelected = selectedThemeId === theme.id;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => applyThemeColorPreset(theme.id)}
                        className={`flex items-center gap-2 p-2 rounded-lg border text-left transition-all ${
                          isSelected
                            ? 'bg-white dark:bg-card border-slate-900 ring-2 ring-slate-900 shadow-sm'
                            : 'bg-white dark:bg-card border-slate-200 dark:border-border hover:border-slate-400'
                        }`}
                      >
                        <div 
                          className="w-4 h-4 rounded-full border border-black/10 shrink-0" 
                          style={{ backgroundColor: theme.primary }}
                        />
                        <span className={`text-[11px] font-semibold truncate ${isSelected ? 'text-slate-900 dark:text-slate-50 font-bold' : 'text-slate-700 dark:text-slate-200'}`}>
                          {theme.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* PENGATURAN ORNAMEN, BLOK HEADER & POLA LATAR ISLAMI */}
              {(() => {
                const isBackSide = activeCardSide === 'back';
                const isSync = editingTemplate.layout.back?.syncWithFront !== false;

                const ornament: IslamicOrnamentConfig = isBackSide && !isSync
                  ? (editingTemplate.layout.back?.ornament || editingTemplate.layout.ornament || ({} as IslamicOrnamentConfig))
                  : (editingTemplate.layout.ornament || ({} as IslamicOrnamentConfig));

                const currentHeader: HeaderLayoutConfig = isBackSide && !isSync
                  ? (editingTemplate.layout.back?.header || editingTemplate.layout.header || ({} as HeaderLayoutConfig))
                  : (editingTemplate.layout.header || ({} as HeaderLayoutConfig));

                const updateOrnament = (patch: any) => {
                  setEditingTemplate(prev => {
                    if (isBackSide && !isSync) {
                      return {
                        ...prev,
                        layout: {
                          ...prev.layout,
                          back: {
                            ...(prev.layout.back || ({} as BackCardLayout)),
                            ornament: {
                              ...(prev.layout.back?.ornament || prev.layout.ornament || {}),
                              ...patch
                            }
                          }
                        }
                      };
                    }
                    return {
                      ...prev,
                      layout: {
                        ...prev.layout,
                        ornament: {
                          ...(prev.layout.ornament || {}),
                          ...patch
                        },
                        ...(isSync ? {
                          back: {
                            ...(prev.layout.back || ({} as BackCardLayout)),
                            ornament: {
                              ...(prev.layout.back?.ornament || prev.layout.ornament || {}),
                              ...patch
                            }
                          }
                        } : {})
                      }
                    };
                  });
                };

                const updateHeaderBlock = (patch: any) => {
                  setEditingTemplate(prev => {
                    if (isBackSide && !isSync) {
                      return {
                        ...prev,
                        layout: {
                          ...prev.layout,
                          back: {
                            ...(prev.layout.back || ({} as BackCardLayout)),
                            header: {
                              ...((prev.layout.back?.header || prev.layout.header) as HeaderLayoutConfig),
                              ...patch
                            }
                          }
                        }
                      };
                    }
                    return {
                      ...prev,
                      layout: {
                        ...prev.layout,
                        header: {
                          ...(prev.layout.header || {}),
                          ...patch
                        },
                        ...(isSync ? {
                          back: {
                            ...(prev.layout.back || ({} as BackCardLayout)),
                            header: {
                              ...((prev.layout.back?.header || prev.layout.header) as HeaderLayoutConfig),
                              ...patch
                            }
                          }
                        } : {})
                      }
                    };
                  });
                };

                const currentBlockShape = currentHeader.blockShape || 'none';
                const currentPattern = ornament.pattern || 'arabesque-star';
                const currentCorner = ornament.cornerOrnament || 'star-badge';
                const currentWatermark = ornament.watermark || 'logo';
                const currentWave = ornament.waveStyle || 'flowing-curve';
                const currentCornerPos = ornament.cornerPosition || 'top-right';

                return (
                  <div className="bg-white dark:bg-card p-4 rounded-xl border border-emerald-200 dark:border-emerald-800 shadow-sm space-y-3.5">
                    {/* Header Ornamen */}
                    <div className="flex items-center justify-between border-b border-emerald-100 dark:border-emerald-800 pb-2.5">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-md bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-700 dark:text-emerald-300 font-bold text-xs">
                          🕌
                        </div>
                        <div>
                          <h4 className="text-xs font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider flex items-center gap-1.5">
                            Pengaturan Ornamen &amp; Blok Header {isBackSide ? (isSync ? '(Sisi Belakang - Terhubung)' : '(Sisi Belakang - Terpisah)') : '(Sisi Depan)'}
                            <Sparkles className="w-3 h-3 text-amber-500 dark:text-amber-400 fill-amber-400" />
                          </h4>
                          <p className="text-[10px] text-slate-600 dark:text-slate-300">
                            Atur blok variasi header, pola geometris, ornamen sudut, watermark, dan gelombang latar kartu
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => updateOrnament({ enableVectorOrnaments: !(ornament.enableVectorOrnaments !== false) })}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-bold border transition-all ${
                            ornament.enableVectorOrnaments !== false
                              ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                              : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 border-slate-300 dark:border-border hover:bg-slate-200'
                          }`}
                        >
                          {ornament.enableVectorOrnaments !== false ? '✓ Ornamen Aktif' : '✕ Ornamen Nonaktif'}
                        </button>
                      </div>
                    </div>

                    {/* Sub-tabs Windows Style untuk jenis ornamen */}
                    <div className="bg-slate-100/90 dark:bg-muted p-1.5 pt-2 rounded-t-xl border border-slate-200 dark:border-border border-b-slate-300">
                      <div className="flex flex-wrap items-end gap-1">
                        {[
                          { id: 'header-block', label: '🏛️ Blok Header', icon: Landmark },
                          { id: 'footer-block', label: '🏷️ Blok Footer', icon: Waves },
                          { id: 'pattern', label: '🌟 Pola Latar (Lattice)', icon: Grid },
                          { id: 'corner', label: '✨ Ornamen Sudut', icon: Star },
                          { id: 'watermark', label: '🔘 Watermark Tengah', icon: Compass },
                          { id: 'wave', label: '🌊 Gelombang & Pita', icon: Waves },
                          { id: 'frame', label: '🖼️ Bingkai Islami', icon: Square }
                        ].map(tab => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => setActiveOrnamentTab(tab.id as any)}
                            className={`px-3 py-1.5 text-[11px] font-bold rounded-t-lg transition-all flex items-center gap-1.5 border select-none ${
                              activeOrnamentTab === tab.id
                                ? 'bg-white dark:bg-card text-emerald-950 border-slate-300 dark:border-border border-b-white shadow-xs z-10 -mb-[7px] pb-2.5 border-t-2 border-t-emerald-600'
                                : 'bg-slate-100/80 dark:bg-muted text-slate-600 dark:text-slate-300 hover:text-slate-900 hover:bg-white/80 border-slate-200 dark:border-border border-b-slate-300'
                            }`}
                          >
                            <tab.icon className="w-3 h-3 text-emerald-700 dark:text-emerald-300" />
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* TAB 1: BLOK HEADER (BANNER) */}
                    {activeOrnamentTab === 'header-block' && (
                      <div className="space-y-3.5 pt-1">
                        <div className="space-y-1.5">
                          <Label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
                            Pilih Bentuk Variasi Blok Header:
                          </Label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {[
                              { id: 'none', label: '✕ Tanpa Blok', desc: 'Teks melayang langsung', icon: '🚫' },
                              { id: 'full-solid', label: '⬛ Persegi Penuh', desc: 'Solid full banner', icon: '🔲' },
                              { id: 'islamic-arch', label: '🕌 Lengkung Mihrab', desc: 'Kubah lengkung Islami', icon: '🕌' },
                              { id: 'curved-wave', label: '🌊 Gelombang Halus', desc: 'Ombak lengkung modern', icon: '🌊' },
                              { id: 'diagonal-cut', label: '📐 Potongan Diagonal', desc: 'Sisi miring dinamis', icon: '📐' },
                              { id: 'floating-capsule', label: '💊 Kapsul Melayang', desc: 'Badge rounded melayang', icon: '💊' },
                              { id: 'gold-ribbon-bar', label: '🎗️ Pita Lis Emas', desc: 'Lis aksen emas di bawah', icon: '🎗️' },
                              { id: 'andalusian-notch', label: '🏰 Lekukan Andalusia', desc: 'Sudut lekuk khas Maroko', icon: '🏰' }
                            ].map(shape => {
                              const isSelected = currentBlockShape === shape.id;
                              return (
                                <button
                                  key={shape.id}
                                  type="button"
                                  onClick={() => updateHeaderBlock({ blockShape: shape.id })}
                                  className={`p-2 rounded-lg border text-left transition-all ${
                                    isSelected
                                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-600 ring-2 ring-emerald-600 text-emerald-900 dark:text-emerald-100 shadow-sm'
                                      : 'bg-white dark:bg-card border-slate-200 dark:border-border hover:border-slate-300 text-slate-700 dark:text-slate-200'
                                  }`}
                                >
                                  <div className="text-[11px] font-bold truncate">{shape.label}</div>
                                  <div className="text-[9px] text-slate-600 dark:text-slate-300 truncate">{shape.desc}</div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {currentBlockShape !== 'none' && (
                          <div className="space-y-3 bg-slate-50 dark:bg-muted/50 p-3 rounded-lg border border-slate-200 dark:border-border">
                            {/* Color Controls */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                              <div className="space-y-1">
                                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">Warna Latar 1 (Gradien Kiri):</span>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="color"
                                    value={currentHeader.blockBgColor || editingTemplate.primaryTextColor || '#064e3b'}
                                    onChange={(e) => updateHeaderBlock({ blockBgColor: e.target.value })}
                                    className="w-7 h-7 rounded border border-slate-300 dark:border-border cursor-pointer p-0.5"
                                  />
                                  <Input
                                    value={currentHeader.blockBgColor || editingTemplate.primaryTextColor || '#064e3b'}
                                    onChange={(e) => updateHeaderBlock({ blockBgColor: e.target.value })}
                                    className="h-7 text-xs font-mono uppercase w-24"
                                  />
                                </div>
                              </div>

                              <div className="space-y-1">
                                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">Warna Latar 2 (Gradien Kanan):</span>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="color"
                                    value={currentHeader.blockBgColor2 || currentHeader.blockBgColor || editingTemplate.primaryTextColor || '#064e3b'}
                                    onChange={(e) => updateHeaderBlock({ blockBgColor2: e.target.value })}
                                    className="w-7 h-7 rounded border border-slate-300 dark:border-border cursor-pointer p-0.5"
                                  />
                                  <Input
                                    value={currentHeader.blockBgColor2 || currentHeader.blockBgColor || editingTemplate.primaryTextColor || '#064e3b'}
                                    onChange={(e) => updateHeaderBlock({ blockBgColor2: e.target.value })}
                                    className="h-7 text-xs font-mono uppercase w-24"
                                  />
                                </div>
                              </div>

                              <div className="space-y-1">
                                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">Warna Garis Lis / Aksen:</span>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="color"
                                    value={currentHeader.blockBorderColor || editingTemplate.accentColor || '#d97706'}
                                    onChange={(e) => updateHeaderBlock({ blockBorderColor: e.target.value })}
                                    className="w-7 h-7 rounded border border-slate-300 dark:border-border cursor-pointer p-0.5"
                                  />
                                  <Input
                                    value={currentHeader.blockBorderColor || editingTemplate.accentColor || '#d97706'}
                                    onChange={(e) => updateHeaderBlock({ blockBorderColor: e.target.value })}
                                    className="h-7 text-xs font-mono uppercase w-24"
                                  />
                                </div>
                              </div>
                            </div>

                            {/* Sliders */}
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-border">
                              <div className="space-y-1">
                                <div className="flex justify-between items-center text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                  <span>Tinggi Blok Header:</span>
                                  <span className="font-mono text-emerald-700 dark:text-emerald-300 font-extrabold">{currentHeader.blockHeight || 44}px</span>
                                </div>
                                <input
                                  type="range"
                                  min="36"
                                  max="56"
                                  step="1"
                                  value={currentHeader.blockHeight || 44}
                                  onChange={(e) => updateHeaderBlock({ blockHeight: parseInt(e.target.value) })}
                                  className="w-full h-1.5 bg-slate-200 dark:bg-muted rounded-lg appearance-none cursor-pointer accent-emerald-600"
                                />
                              </div>

                              <div className="space-y-1">
                                <div className="flex justify-between items-center text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                  <span>Ketebalan Garis Lis:</span>
                                  <span className="font-mono text-emerald-700 dark:text-emerald-300 font-extrabold">{currentHeader.blockBorderSize !== undefined ? currentHeader.blockBorderSize : 1.5}px</span>
                                </div>
                                <input
                                  type="range"
                                  min="0"
                                  max="4"
                                  step="0.5"
                                  value={currentHeader.blockBorderSize !== undefined ? currentHeader.blockBorderSize : 1.5}
                                  onChange={(e) => updateHeaderBlock({ blockBorderSize: parseFloat(e.target.value) })}
                                  className="w-full h-1.5 bg-slate-200 dark:bg-muted rounded-lg appearance-none cursor-pointer accent-emerald-600"
                                />
                              </div>

                              <div className="space-y-1">
                                <div className="flex justify-between items-center text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                  <span>Kepekatan / Opasitas Blok:</span>
                                  <span className="font-mono text-emerald-700 dark:text-emerald-300 font-extrabold">{Math.round((currentHeader.blockOpacity !== undefined ? currentHeader.blockOpacity : 1.0) * 100)}%</span>
                                </div>
                                <input
                                  type="range"
                                  min="0.1"
                                  max="1.0"
                                  step="0.05"
                                  value={currentHeader.blockOpacity !== undefined ? currentHeader.blockOpacity : 1.0}
                                  onChange={(e) => updateHeaderBlock({ blockOpacity: parseFloat(e.target.value) })}
                                  className="w-full h-1.5 bg-slate-200 dark:bg-muted rounded-lg appearance-none cursor-pointer accent-emerald-600"
                                />
                              </div>
                            </div>

                            {/* Text Contrast Shortcuts */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-border">
                              <span className="text-[10px] text-slate-600 dark:text-slate-300 font-medium">Bantuan Otomatis Warna Teks:</span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => updateHeaderBlock({
                                    colorSubtitle: '#fde047',
                                    colorInstitution: '#ffffff',
                                    colorLocation: '#e2e8f0'
                                  })}
                                  className="px-2.5 py-1 text-[10px] font-bold bg-emerald-600 text-white rounded-md hover:bg-emerald-700 shadow-sm"
                                >
                                  ✨ Teks Kontras (Putih/Emas)
                                </button>
                                <button
                                  type="button"
                                  onClick={() => updateHeaderBlock({
                                    colorSubtitle: editingTemplate.accentColor || '#d97706',
                                    colorInstitution: editingTemplate.primaryTextColor || '#1b4332',
                                    colorLocation: editingTemplate.secondaryTextColor || '#64748b'
                                  })}
                                  className="px-2.5 py-1 text-[10px] font-bold bg-white dark:bg-card text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-border rounded-md hover:bg-slate-100 dark:hover:bg-muted"
                                >
                                  🔄 Reset Teks Normal
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB FOOTER-BLOCK: BENTUK BLOK FOOTER (BANNER BAWAH) */}
                    {activeOrnamentTab === 'footer-block' && (
                      <div className="space-y-3.5 pt-1">
                        <div className="space-y-1.5">
                          <Label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
                            Pilih Bentuk Variasi Blok Footer (9 Pilihan Desain):
                          </Label>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {[
                              { id: 'none', label: 'Transparan', desc: 'Tanpa blok latar, teks melayang', icon: '🚫' },
                              { id: 'full-solid', label: 'Solid Bar', desc: 'Pita persegi klasik bawah', icon: '⬛' },
                              { id: 'curved-wave-up', label: 'Gelombang', desc: 'Lekukan gelombang melengkung naik', icon: '🌊' },
                              { id: 'islamic-arch-up', label: 'Kubah Mihrab', desc: 'Lengkung kubah islami naik di tengah', icon: '🕌' },
                              { id: 'floating-capsule', label: 'Kapsul Melayang', desc: 'Pita melayang bentuk kapsul membulat', icon: '💊' },
                              { id: 'diagonal-cut', label: 'Potongan Diagonal', desc: 'Gaya geometris sudut miring dinamis', icon: '📐' },
                              { id: 'gold-ribbon-bar', label: 'Pita Lis Emas', desc: 'Pita solid dengan lis aksen emas ganda', icon: '🎗️' },
                              { id: 'andalusian-notch', label: 'Andalusia / Maroko', desc: 'Lekukan khas arsitektur maroko', icon: '🏛️' },
                              { id: 'dual-floating-badge', label: 'Dua Badge', desc: 'Dua kapsul terpisah kiri & kanan', icon: '🏷️' }
                            ].map((shapeOpt) => {
                              const currentShape = editingTemplate.layout.footer.blockShape || (editingTemplate.layout.footer.useBgColor ? 'full-solid' : 'none');
                              const isSelected = currentShape === shapeOpt.id;

                              return (
                                <button
                                  key={shapeOpt.id}
                                  type="button"
                                  onClick={() => setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      footer: {
                                        ...prev.layout.footer,
                                        blockShape: shapeOpt.id as any,
                                        useBgColor: shapeOpt.id !== 'none'
                                      }
                                    }
                                  }))}
                                  className={`p-2.5 rounded-xl border text-left transition-all relative ${
                                    isSelected
                                      ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-600 shadow-xs ring-1 ring-emerald-600'
                                      : 'bg-white dark:bg-card border-slate-200 dark:border-border hover:border-emerald-300 hover:bg-slate-50 dark:hover:bg-muted/50'
                                  }`}
                                >
                                  <div className="flex items-center gap-1.5 mb-1">
                                    <span className="text-base">{shapeOpt.icon}</span>
                                    <span className={`text-[11px] font-bold truncate ${isSelected ? 'text-emerald-900 dark:text-emerald-100' : 'text-slate-700 dark:text-slate-200'}`}>
                                      {shapeOpt.label}
                                    </span>
                                  </div>
                                  <p className="text-[9px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-tight">{shapeOpt.desc}</p>
                                  {isSelected && (
                                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-600"></span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {(editingTemplate.layout.footer.blockShape || (editingTemplate.layout.footer.useBgColor ? 'full-solid' : 'none')) !== 'none' && (
                          <div className="p-3 bg-slate-50 dark:bg-muted/50 rounded-xl border border-slate-200 dark:border-border space-y-3">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <div className="space-y-1">
                                <Label className="text-[10px] font-bold text-slate-700 dark:text-slate-200">Warna Solid Kiri</Label>
                                <div className="flex items-center gap-1.5">
                                  <input 
                                    type="color" 
                                    value={editingTemplate.layout.footer.bgColor || editingTemplate.accentColor || '#2d6a4f'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTemplate(prev => ({
                                        ...prev,
                                        layout: {
                                          ...prev.layout,
                                          footer: { ...prev.layout.footer, bgColor: val }
                                        }
                                      }));
                                    }}
                                    className="w-6 h-6 rounded border cursor-pointer p-0"
                                  />
                                  <Input
                                    value={editingTemplate.layout.footer.bgColor || editingTemplate.accentColor || '#2d6a4f'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTemplate(prev => ({
                                        ...prev,
                                        layout: {
                                          ...prev.layout,
                                          footer: { ...prev.layout.footer, bgColor: val }
                                        }
                                      }));
                                    }}
                                    className="h-6 text-[10px] font-mono uppercase px-1 flex-1"
                                  />
                                </div>
                              </div>

                              <div className="space-y-1">
                                <Label className="text-[10px] font-bold text-slate-700 dark:text-slate-200">Warna Gradien Kanan</Label>
                                <div className="flex items-center gap-1.5">
                                  <input 
                                    type="color" 
                                    value={editingTemplate.layout.footer.bgColor2 || editingTemplate.layout.footer.bgColor || editingTemplate.accentColor || '#2d6a4f'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTemplate(prev => ({
                                        ...prev,
                                        layout: {
                                          ...prev.layout,
                                          footer: { ...prev.layout.footer, bgColor2: val }
                                        }
                                      }));
                                    }}
                                    className="w-6 h-6 rounded border cursor-pointer p-0"
                                  />
                                  <Input
                                    value={editingTemplate.layout.footer.bgColor2 || editingTemplate.layout.footer.bgColor || editingTemplate.accentColor || '#2d6a4f'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTemplate(prev => ({
                                        ...prev,
                                        layout: {
                                          ...prev.layout,
                                          footer: { ...prev.layout.footer, bgColor2: val }
                                        }
                                      }));
                                    }}
                                    className="h-6 text-[10px] font-mono uppercase px-1 flex-1"
                                  />
                                </div>
                              </div>

                              <div className="space-y-1">
                                <Label className="text-[10px] font-bold text-slate-700 dark:text-slate-200">Warna Lis Aksen/Emas</Label>
                                <div className="flex items-center gap-1.5">
                                  <input 
                                    type="color" 
                                    value={editingTemplate.layout.footer.borderTopColor || editingTemplate.accentLightColor || '#fde047'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTemplate(prev => ({
                                        ...prev,
                                        layout: {
                                          ...prev.layout,
                                          footer: { ...prev.layout.footer, borderTopColor: val }
                                        }
                                      }));
                                    }}
                                    className="w-6 h-6 rounded border cursor-pointer p-0"
                                  />
                                  <Input
                                    value={editingTemplate.layout.footer.borderTopColor || editingTemplate.accentLightColor || '#fde047'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTemplate(prev => ({
                                        ...prev,
                                        layout: {
                                          ...prev.layout,
                                          footer: { ...prev.layout.footer, borderTopColor: val }
                                        }
                                      }));
                                    }}
                                    className="h-6 text-[10px] font-mono uppercase px-1 flex-1"
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200 dark:border-border">
                              <div className="space-y-1">
                                <div className="flex justify-between text-[9.5px] font-medium text-slate-700 dark:text-slate-200">
                                  <span>Tinggi Blok</span>
                                  <span className="font-mono text-emerald-700 dark:text-emerald-300 font-bold">
                                    {editingTemplate.layout.footer.h || 18}px
                                  </span>
                                </div>
                                <input 
                                  type="range" 
                                  min="14" 
                                  max="36" 
                                  value={editingTemplate.layout.footer.h || 18}
                                  onChange={(e) => {
                                    const val = parseInt(e.target.value);
                                    setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        footer: { ...prev.layout.footer, h: val }
                                      }
                                    }));
                                  }}
                                  className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                                />
                              </div>

                              <div className="space-y-1">
                                <div className="flex justify-between text-[9.5px] font-medium text-slate-700 dark:text-slate-200">
                                  <span>Posisi Bawah</span>
                                  <span className="font-mono text-emerald-700 dark:text-emerald-300 font-bold">
                                    {editingTemplate.layout.footer.bottom || 0}px
                                  </span>
                                </div>
                                <input 
                                  type="range" 
                                  min="0" 
                                  max="25" 
                                  value={editingTemplate.layout.footer.bottom || 0}
                                  onChange={(e) => {
                                    const val = parseInt(e.target.value);
                                    setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        footer: { ...prev.layout.footer, bottom: val }
                                      }
                                    }));
                                  }}
                                  className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                                />
                              </div>

                              <div className="space-y-1">
                                <div className="flex justify-between text-[9.5px] font-medium text-slate-700 dark:text-slate-200">
                                  <span>Ketebalan Lis</span>
                                  <span className="font-mono text-emerald-700 dark:text-emerald-300 font-bold">
                                    {editingTemplate.layout.footer.borderTopWidth !== undefined ? editingTemplate.layout.footer.borderTopWidth : 1.5}px
                                  </span>
                                </div>
                                <input 
                                  type="range" 
                                  min="0" 
                                  max="4" 
                                  step="0.5"
                                  value={editingTemplate.layout.footer.borderTopWidth !== undefined ? editingTemplate.layout.footer.borderTopWidth : 1.5}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value);
                                    setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        footer: { ...prev.layout.footer, borderTopWidth: val }
                                      }
                                    }));
                                  }}
                                  className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                                />
                              </div>

                              <div className="space-y-1">
                                <div className="flex justify-between text-[9.5px] font-medium text-slate-700 dark:text-slate-200">
                                  <span>Opasitas Blok</span>
                                  <span className="font-mono text-emerald-700 dark:text-emerald-300 font-bold">
                                    {Math.round((editingTemplate.layout.footer.blockOpacity !== undefined ? editingTemplate.layout.footer.blockOpacity : 1.0) * 100)}%
                                  </span>
                                </div>
                                <input 
                                  type="range" 
                                  min="0.2" 
                                  max="1.0" 
                                  step="0.05"
                                  value={editingTemplate.layout.footer.blockOpacity !== undefined ? editingTemplate.layout.footer.blockOpacity : 1.0}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value);
                                    setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        footer: { ...prev.layout.footer, blockOpacity: val }
                                      }
                                    }));
                                  }}
                                  className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 2: POLA LATAR GEOMETRIS ISLAMI */}
                    {activeOrnamentTab === 'pattern' && (
                      <div className="space-y-3 pt-1">
                        <div className="space-y-1.5">
                          <Label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
                            Pilih Bentuk Pola Latar Geometris Islami:
                          </Label>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {[
                              { id: 'arabesque-star', label: '🌟 Bintang 8 (Rub El Hizb)', desc: 'Klasik geometris bintang 8' },
                              { id: 'moroccan-arch', label: '🕌 Lengkung Mihrab', desc: 'Lengkung kubah maroko' },
                              { id: 'islamic-lattice', label: '🔲 Kisi Geometris Arab', desc: 'Anyaman geometris girih' },
                              { id: 'floral-mandala', label: '🌸 Mandala Puspa Melati', desc: 'Sulur bunga simetris' },
                              { id: 'star-12', label: '⭐ Bintang 12 Segi', desc: 'Pola geometris 12 segi' },
                              { id: 'none', label: '✕ Tanpa Pola (Polos)', desc: 'Latar belakang bersih' }
                            ].map(pat => {
                              const isSelected = currentPattern === pat.id;
                              return (
                                <button
                                  key={pat.id}
                                  type="button"
                                  onClick={() => updateOrnament({ pattern: pat.id })}
                                  className={`p-2 rounded-lg border text-left transition-all ${
                                    isSelected
                                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-600 ring-2 ring-emerald-600 text-emerald-900 dark:text-emerald-100 shadow-sm'
                                      : 'bg-white dark:bg-card border-slate-200 dark:border-border hover:border-slate-300 text-slate-700 dark:text-slate-200'
                                  }`}
                                >
                                  <div className="text-[11px] font-bold truncate">{pat.label}</div>
                                  <div className="text-[9px] text-slate-600 dark:text-slate-300 truncate">{pat.desc}</div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {currentPattern !== 'none' && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 dark:bg-muted/50 p-3 rounded-lg border border-slate-200 dark:border-border">
                            <div className="space-y-1">
                              <div className="flex justify-between items-center text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                <span>Kepekatan / Opasitas Pola:</span>
                                <span className="font-mono text-emerald-700 dark:text-emerald-300 font-extrabold">
                                  {Math.round((ornament.patternOpacity !== undefined ? ornament.patternOpacity : 0.04) * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min="0.01"
                                max="0.20"
                                step="0.005"
                                value={ornament.patternOpacity !== undefined ? ornament.patternOpacity : 0.04}
                                onChange={(e) => updateOrnament({ patternOpacity: parseFloat(e.target.value) })}
                                className="w-full h-1.5 bg-slate-200 dark:bg-muted rounded-lg appearance-none cursor-pointer accent-emerald-600"
                              />
                            </div>

                            <div className="space-y-1">
                              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">Warna Pola:</span>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={ornament.patternColor || editingTemplate.accentColor || '#d97706'}
                                  onChange={(e) => updateOrnament({ patternColor: e.target.value })}
                                  className="w-7 h-7 rounded border border-slate-300 dark:border-border cursor-pointer p-0.5"
                                />
                                <Input
                                  value={ornament.patternColor || editingTemplate.accentColor || '#d97706'}
                                  onChange={(e) => updateOrnament({ patternColor: e.target.value })}
                                  className="h-7 text-xs font-mono uppercase w-28"
                                />
                                <button
                                  type="button"
                                  onClick={() => updateOrnament({ patternColor: editingTemplate.accentColor })}
                                  className="px-2 py-1 text-[10px] font-bold bg-white dark:bg-card border border-slate-300 dark:border-border rounded hover:bg-slate-100 dark:hover:bg-muted"
                                >
                                  Ikut Aksen
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 3: ORNAMEN SUDUT ISLAMI */}
                    {activeOrnamentTab === 'corner' && (
                      <div className="space-y-3 pt-1">
                        <div className="space-y-1.5">
                          <Label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
                            Pilih Bentuk Ornamen Sudut:
                          </Label>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {[
                              { id: 'star-badge', label: '۞ Bintang 8 Emas', desc: 'Bintang 8 berlingkar konsentris' },
                              { id: 'crescent-star', label: '🌙 Bulan Sabit Bintang', desc: 'Bulan sabit merangkul bintang' },
                              { id: 'lantern', label: '🏮 Lentera Ramadhan', desc: 'Lentera fanous gantung' },
                              { id: 'mosque-dome', label: '🕌 Kubah & Menara', desc: 'Siluet kubah masjid bertingkat' },
                              { id: 'floral-corner', label: '🌿 Sulur Arabesque', desc: 'Ukiran sudut sulur klasik' },
                              { id: 'none', label: '✕ Tanpa Ornamen', desc: 'Bersih tanpa hiasan sudut' }
                            ].map(crn => {
                              const isSelected = currentCorner === crn.id;
                              return (
                                <button
                                  key={crn.id}
                                  type="button"
                                  onClick={() => updateOrnament({ cornerOrnament: crn.id })}
                                  className={`p-2 rounded-lg border text-left transition-all ${
                                    isSelected
                                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-600 ring-2 ring-emerald-600 text-emerald-900 dark:text-emerald-100 shadow-sm'
                                      : 'bg-white dark:bg-card border-slate-200 dark:border-border hover:border-slate-300 text-slate-700 dark:text-slate-200'
                                  }`}
                                >
                                  <div className="text-[11px] font-bold truncate">{crn.label}</div>
                                  <div className="text-[9px] text-slate-600 dark:text-slate-300 truncate">{crn.desc}</div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {currentCorner !== 'none' && (
                          <div className="space-y-3 bg-slate-50 dark:bg-muted/50 p-3 rounded-lg border border-slate-200 dark:border-border">
                            <div className="space-y-1.5">
                              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">Posisi Sudut:</span>
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                {[
                                  { id: 'top-right', label: '↗️ Kanan Atas' },
                                  { id: 'top-left', label: '↖️ Kiri Atas' },
                                  { id: 'both-top', label: '↔️ Kedua Sudut Atas' },
                                  { id: 'all-corners', label: '🔲 Semua 4 Sudut' }
                                ].map(pos => (
                                  <button
                                    key={pos.id}
                                    type="button"
                                    onClick={() => updateOrnament({ cornerPosition: pos.id })}
                                    className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                      currentCornerPos === pos.id
                                        ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                                        : 'bg-white dark:bg-card text-slate-700 dark:text-slate-200 border-slate-200 dark:border-border hover:bg-slate-100 dark:hover:bg-muted'
                                    }`}
                                  >
                                    {pos.label}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-border">
                              <div className="space-y-1">
                                <div className="flex justify-between items-center text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                  <span>Ukuran:</span>
                                  <span className="font-mono text-emerald-700 dark:text-emerald-300 font-extrabold">{ornament.cornerSize || 24}px</span>
                                </div>
                                <input
                                  type="range"
                                  min="16"
                                  max="45"
                                  value={ornament.cornerSize || 24}
                                  onChange={(e) => updateOrnament({ cornerSize: parseInt(e.target.value) })}
                                  className="w-full h-1.5 bg-slate-200 dark:bg-muted rounded-lg appearance-none cursor-pointer accent-emerald-600"
                                />
                              </div>

                              <div className="space-y-1">
                                <div className="flex justify-between items-center text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                  <span>Opasitas:</span>
                                  <span className="font-mono text-emerald-700 dark:text-emerald-300 font-extrabold">
                                    {Math.round((ornament.cornerOpacity !== undefined ? ornament.cornerOpacity : 0.45) * 100)}%
                                  </span>
                                </div>
                                <input
                                  type="range"
                                  min="0.1"
                                  max="1.0"
                                  step="0.05"
                                  value={ornament.cornerOpacity !== undefined ? ornament.cornerOpacity : 0.45}
                                  onChange={(e) => updateOrnament({ cornerOpacity: parseFloat(e.target.value) })}
                                  className="w-full h-1.5 bg-slate-200 dark:bg-muted rounded-lg appearance-none cursor-pointer accent-emerald-600"
                                />
                              </div>

                              <div className="space-y-1">
                                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">Warna:</span>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="color"
                                    value={ornament.cornerColor || editingTemplate.accentColor || '#d97706'}
                                    onChange={(e) => updateOrnament({ cornerColor: e.target.value })}
                                    className="w-7 h-7 rounded border border-slate-300 dark:border-border cursor-pointer p-0.5"
                                  />
                                  <Input
                                    value={ornament.cornerColor || editingTemplate.accentColor || '#d97706'}
                                    onChange={(e) => updateOrnament({ cornerColor: e.target.value })}
                                    className="h-7 text-xs font-mono uppercase w-24"
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 4: WATERMARK TENGAH */}
                    {activeOrnamentTab === 'watermark' && (
                      <div className="space-y-3 pt-1">
                        <div className="space-y-1.5">
                          <Label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
                            Pilih Watermark Latar Belakang:
                          </Label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {[
                              { id: 'logo', label: '🏷️ Logo Resmi Ponpes', desc: 'Logo ICT pondok' },
                              { id: 'mandala', label: '۞ Mandala Bintang', desc: 'Bintang geometris megah' },
                              { id: 'dome', label: '🕌 Siluet Kubah', desc: 'Kubah masjid bertingkat' },
                              { id: 'none', label: '✕ Tanpa Watermark', desc: 'Bersih polos' }
                            ].map(wm => {
                              const isSelected = currentWatermark === wm.id;
                              return (
                                <button
                                  key={wm.id}
                                  type="button"
                                  onClick={() => updateOrnament({ watermark: wm.id })}
                                  className={`p-2 rounded-lg border text-left transition-all ${
                                    isSelected
                                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-600 ring-2 ring-emerald-600 text-emerald-900 dark:text-emerald-100 shadow-sm'
                                      : 'bg-white dark:bg-card border-slate-200 dark:border-border hover:border-slate-300 text-slate-700 dark:text-slate-200'
                                  }`}
                                >
                                  <div className="text-[11px] font-bold truncate">{wm.label}</div>
                                  <div className="text-[9px] text-slate-600 dark:text-slate-300 truncate">{wm.desc}</div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {currentWatermark !== 'none' && (
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 dark:bg-muted/50 p-3 rounded-lg border border-slate-200 dark:border-border">
                            <div className="space-y-1">
                              <div className="flex justify-between items-center text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                <span>Ukuran Watermark:</span>
                                <span className="font-mono text-emerald-700 dark:text-emerald-300 font-extrabold">{ornament.watermarkSize || 120}px</span>
                              </div>
                              <input
                                type="range"
                                min="60"
                                max="180"
                                value={ornament.watermarkSize || 120}
                                onChange={(e) => updateOrnament({ watermarkSize: parseInt(e.target.value) })}
                                className="w-full h-1.5 bg-slate-200 dark:bg-muted rounded-lg appearance-none cursor-pointer accent-emerald-600"
                              />
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between items-center text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                <span>Transparansi / Opasitas:</span>
                                <span className="font-mono text-emerald-700 dark:text-emerald-300 font-extrabold">
                                  {Math.round((ornament.watermarkOpacity !== undefined ? ornament.watermarkOpacity : 0.05) * 100)}%
                                </span>
                              </div>
                              <input
                                type="range"
                                min="0.01"
                                max="0.25"
                                step="0.01"
                                value={ornament.watermarkOpacity !== undefined ? ornament.watermarkOpacity : 0.05}
                                onChange={(e) => updateOrnament({ watermarkOpacity: parseFloat(e.target.value) })}
                                className="w-full h-1.5 bg-slate-200 dark:bg-muted rounded-lg appearance-none cursor-pointer accent-emerald-600"
                              />
                            </div>

                            <div className="space-y-1">
                              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">Warna Watermark:</span>
                              <div className="flex items-center gap-2">
                                <input
                                  type="color"
                                  value={ornament.watermarkColor || editingTemplate.accentColor || '#d97706'}
                                  onChange={(e) => updateOrnament({ watermarkColor: e.target.value })}
                                  className="w-7 h-7 rounded border border-slate-300 dark:border-border cursor-pointer p-0.5"
                                />
                                <Input
                                  value={ornament.watermarkColor || editingTemplate.accentColor || '#d97706'}
                                  onChange={(e) => updateOrnament({ watermarkColor: e.target.value })}
                                  className="h-7 text-xs font-mono uppercase w-24"
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 5: GELOMBANG VEKTOR & PITA */}
                    {activeOrnamentTab === 'wave' && (
                      <div className="space-y-3.5 pt-1">
                        <div className="space-y-1.5">
                          <Label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
                            Pilih Bentuk Gelombang Vektor Latar:
                          </Label>
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {[
                              { id: 'flowing-curve', label: '🌊 Lengkung Anggun Kanan', desc: 'Gelombang halus dinamis' },
                              { id: 'diagonal-ribbon', label: '📐 Pita Diagonal Elegan', desc: 'Pita sudut geometris' },
                              { id: 'bottom-wave', label: '〰️ Gelombang Bawah', desc: 'Lapisan gelombang dasar' },
                              { id: 'none', label: '✕ Tanpa Gelombang', desc: 'Hanya pola geometris' }
                            ].map(wv => {
                              const isSelected = currentWave === wv.id;
                              return (
                                <button
                                  key={wv.id}
                                  type="button"
                                  onClick={() => updateOrnament({ waveStyle: wv.id })}
                                  className={`p-2 rounded-lg border text-left transition-all ${
                                    isSelected
                                      ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-600 ring-2 ring-emerald-600 text-emerald-900 dark:text-emerald-100 shadow-sm'
                                      : 'bg-white dark:bg-card border-slate-200 dark:border-border hover:border-slate-300 text-slate-700 dark:text-slate-200'
                                  }`}
                                >
                                  <div className="text-[11px] font-bold truncate">{wv.label}</div>
                                  <div className="text-[9px] text-slate-600 dark:text-slate-300 truncate">{wv.desc}</div>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {currentWave !== 'none' && (
                          <div className="space-y-3 bg-slate-50 dark:bg-muted/50 p-3 rounded-lg border border-slate-200 dark:border-border">
                            <div className="flex items-center justify-between">
                              <div>
                                <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 block">
                                  Garis Pita Kilau Emas (Gold Highlight Ribbon):
                                </span>
                                <span className="text-[10px] text-slate-600 dark:text-slate-300">
                                  Garis emas mewah yang membatasi lengkungan gelombang
                                </span>
                              </div>
                              <button
                                type="button"
                                onClick={() => updateOrnament({ showGoldRibbon: !(ornament.showGoldRibbon !== false) })}
                                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                                  ornament.showGoldRibbon !== false
                                    ? 'bg-amber-500 text-white border-amber-600 shadow-sm'
                                    : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border-slate-300 dark:border-border hover:bg-slate-100 dark:hover:bg-muted'
                                }`}
                              >
                                {ornament.showGoldRibbon !== false ? '✓ Pita Emas Aktif' : '✕ Pita Sembunyi'}
                              </button>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200 dark:border-border">
                              <div className="space-y-1">
                                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">Warna Gelombang 1:</span>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="color"
                                    value={ornament.waveColor1 || editingTemplate.primaryTextColor || '#1b4332'}
                                    onChange={(e) => updateOrnament({ waveColor1: e.target.value })}
                                    className="w-7 h-7 rounded border border-slate-300 dark:border-border cursor-pointer p-0.5"
                                  />
                                  <Input
                                    value={ornament.waveColor1 || editingTemplate.primaryTextColor || '#1b4332'}
                                    onChange={(e) => updateOrnament({ waveColor1: e.target.value })}
                                    className="h-7 text-xs font-mono uppercase w-24"
                                  />
                                </div>
                              </div>

                              <div className="space-y-1">
                                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">Warna Gelombang 2:</span>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="color"
                                    value={ornament.waveColor2 || editingTemplate.accentColor || '#d97706'}
                                    onChange={(e) => updateOrnament({ waveColor2: e.target.value })}
                                    className="w-7 h-7 rounded border border-slate-300 dark:border-border cursor-pointer p-0.5"
                                  />
                                  <Input
                                    value={ornament.waveColor2 || editingTemplate.accentColor || '#d97706'}
                                    onChange={(e) => updateOrnament({ waveColor2: e.target.value })}
                                    className="h-7 text-xs font-mono uppercase w-24"
                                  />
                                </div>
                              </div>

                              <div className="space-y-1">
                                <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">Warna Pita Kilau:</span>
                                <div className="flex items-center gap-2">
                                  <input
                                    type="color"
                                    value={ornament.waveRibbonColor || editingTemplate.accentLightColor || '#fde047'}
                                    onChange={(e) => updateOrnament({ waveRibbonColor: e.target.value })}
                                    className="w-7 h-7 rounded border border-slate-300 dark:border-border cursor-pointer p-0.5"
                                  />
                                  <Input
                                    value={ornament.waveRibbonColor || editingTemplate.accentLightColor || '#fde047'}
                                    onChange={(e) => updateOrnament({ waveRibbonColor: e.target.value })}
                                    className="h-7 text-xs font-mono uppercase w-24"
                                  />
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 6: BINGKAI ISLAMI */}
                    {activeOrnamentTab === 'frame' && (
                      <div className="space-y-3 pt-1">
                        <div className="flex items-center justify-between bg-slate-50 dark:bg-muted/50 p-3 rounded-lg border border-slate-200 dark:border-border">
                          <div>
                            <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 block">
                              Bingkai Garis Hiasan Islami (Inner Frame):
                            </span>
                            <span className="text-[10px] text-slate-600 dark:text-slate-300">
                              Garis tepi kartu dengan aksen sudut halus
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => updateOrnament({ showBorderFrame: !ornament.showBorderFrame })}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all ${
                              ornament.showBorderFrame
                                ? 'bg-emerald-700 text-white border-emerald-800 shadow-sm'
                                : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border-slate-300 dark:border-border hover:bg-slate-100 dark:hover:bg-muted'
                            }`}
                          >
                            {ornament.showBorderFrame ? '✓ Bingkai Aktif' : '✕ Bingkai Nonaktif'}
                          </button>
                        </div>

                        {ornament.showBorderFrame && (
                          <div className="flex items-center gap-3 bg-slate-50 dark:bg-muted/50 p-3 rounded-lg border border-slate-200 dark:border-border">
                            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">Warna Bingkai:</span>
                            <input
                              type="color"
                              value={ornament.frameColor || editingTemplate.accentColor || '#d97706'}
                              onChange={(e) => updateOrnament({ frameColor: e.target.value })}
                              className="w-7 h-7 rounded border border-slate-300 dark:border-border cursor-pointer p-0.5"
                            />
                            <Input
                              value={ornament.frameColor || editingTemplate.accentColor || '#d97706'}
                              onChange={(e) => updateOrnament({ frameColor: e.target.value })}
                              className="h-7 text-xs font-mono uppercase w-28"
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Layout Tuning */}
              <div className="space-y-4 bg-white dark:bg-card p-4 rounded-xl border border-slate-200 dark:border-border">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                    <Sliders className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                    Penyesuaian Manual Detail Tata Letak
                  </h4>
                </div>

                {/* Pengaturan Kelengkungan Sudut Kartu */}
                <div className="bg-slate-50 dark:bg-muted/50 p-3 rounded-xl border border-slate-200 dark:border-border space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block">
                      Kelengkungan Sudut Luar Kartu (Tajam / Tumpul)
                    </span>
                    <span className="font-mono font-bold text-xs text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/30 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800">
                      {editingTemplate.layout.cardBorderRadius !== undefined ? editingTemplate.layout.cardBorderRadius : 9}px {editingTemplate.layout.cardBorderRadius === 0 ? '(Siku / Tajam)' : '(Membulat / Tumpul)'}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <input 
                      type="range" 
                      min="0" 
                      max="20" 
                      value={editingTemplate.layout.cardBorderRadius !== undefined ? editingTemplate.layout.cardBorderRadius : 9}
                      onChange={(e) => {
                        const val = parseInt(e.target.value);
                        setEditingTemplate(prev => ({
                          ...prev,
                          layout: {
                            ...prev.layout,
                            cardBorderRadius: val
                          }
                        }));
                      }}
                      className="flex-1 h-2 bg-slate-200 dark:bg-muted rounded-lg cursor-pointer accent-blue-600"
                    />
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setEditingTemplate(prev => ({
                          ...prev,
                          layout: { ...prev.layout, cardBorderRadius: 0 }
                        }))}
                        className={`px-2 py-1 text-[10px] font-bold rounded border ${
                          editingTemplate.layout.cardBorderRadius === 0
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-white dark:bg-card text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-muted/50'
                        }`}
                      >
                        Tajam (0px)
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTemplate(prev => ({
                          ...prev,
                          layout: { ...prev.layout, cardBorderRadius: 9 }
                        }))}
                        className={`px-2 py-1 text-[10px] font-bold rounded border ${
                          (editingTemplate.layout.cardBorderRadius === undefined || editingTemplate.layout.cardBorderRadius === 9)
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-white dark:bg-card text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-muted/50'
                        }`}
                      >
                        Standar (9px)
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingTemplate(prev => ({
                          ...prev,
                          layout: { ...prev.layout, cardBorderRadius: 16 }
                        }))}
                        className={`px-2 py-1 text-[10px] font-bold rounded border ${
                          editingTemplate.layout.cardBorderRadius === 16
                            ? 'bg-blue-700 text-white border-blue-700'
                            : 'bg-white dark:bg-card text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-muted/50'
                        }`}
                      >
                        Ekstra Tumpul (16px)
                      </button>
                    </div>
                  </div>
                </div>

                {/* Sub Tabs: Sisi Depan vs Sisi Belakang */}
                <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-muted rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveLayoutTab('front');
                      setPreviewSide('front');
                    }}
                    className={`flex-1 py-2 px-3 rounded-md text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                      activeLayoutTab === 'front'
                        ? 'bg-white dark:bg-card text-blue-700 dark:text-blue-300 shadow-sm border border-blue-200 dark:border-blue-800'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-700'
                    }`}
                  >
                    <span>🎴</span> Sisi Depan (Identitas & Kop)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveLayoutTab('back');
                      setPreviewSide('back');
                    }}
                    className={`flex-1 py-2 px-3 rounded-md text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                      activeLayoutTab === 'back'
                        ? 'bg-white dark:bg-card text-emerald-800 dark:text-emerald-200 shadow-sm border border-emerald-200 dark:border-emerald-800'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-700'
                    }`}
                  >
                    <span>📜</span> Sisi Belakang (Tata Tertib)
                  </button>
                </div>

                {/* SISI DEPAN CONTROLS */}
                {activeLayoutTab === 'front' && (
                  <div className="space-y-4 pt-1">
                    {/* 1. Header & Kop Lembaga */}
                    <div className="space-y-3 bg-blue-50/40 dark:bg-blue-950/30 p-3 rounded-xl border border-blue-100 dark:border-blue-800">
                      <div className="flex items-center justify-between border-b border-blue-100/80 dark:border-blue-800 pb-1.5">
                        <span className="text-[11px] font-bold text-blue-900 dark:text-blue-100 uppercase tracking-wider">
                          1. Kop Lembaga &amp; Judul Depan
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingTemplate(prev => ({
                              ...prev,
                              layout: {
                                ...prev.layout,
                                header: { ...prev.layout.header, textAlign: 'left' }
                              }
                            }))}
                            className={`px-2 py-0.5 text-[10px] font-semibold rounded ${
                              (editingTemplate.layout.header.textAlign || 'left') === 'left'
                                ? 'bg-blue-600 text-white'
                                : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border'
                            }`}
                          >
                            Rata Kiri
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingTemplate(prev => ({
                              ...prev,
                              layout: {
                                ...prev.layout,
                                header: { ...prev.layout.header, textAlign: 'center' }
                              }
                            }))}
                            className={`px-2 py-0.5 text-[10px] font-semibold rounded ${
                              editingTemplate.layout.header.textAlign === 'center'
                                ? 'bg-blue-600 text-white'
                                : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border'
                            }`}
                          >
                            Rata Tengah
                          </button>
                        </div>
                      </div>

                      {/* Header Posisi X & Y */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Posisi Header X</span>
                            <span className="font-mono text-blue-700 dark:text-blue-400">{editingTemplate.layout.header.x}px</span>
                          </div>
                          <input 
                            type="range" 
                            min="5" 
                            max="180" 
                            value={editingTemplate.layout.header.x}
                            onChange={(e) => setEditingTemplate(prev => ({
                              ...prev,
                              layout: {
                                ...prev.layout,
                                header: { ...prev.layout.header, x: parseInt(e.target.value) }
                              }
                            }))}
                            className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Posisi Header Y</span>
                            <span className="font-mono text-blue-700 dark:text-blue-400">{editingTemplate.layout.header.y}px</span>
                          </div>
                          <input 
                            type="range" 
                            min="2" 
                            max="80" 
                            value={editingTemplate.layout.header.y}
                            onChange={(e) => setEditingTemplate(prev => ({
                              ...prev,
                              layout: {
                                ...prev.layout,
                                header: { ...prev.layout.header, y: parseInt(e.target.value) }
                              }
                            }))}
                            className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                          />
                        </div>
                      </div>

                      {/* Header Font Family & Spacing */}
                      <div className="grid grid-cols-2 gap-3 pt-1 border-t border-blue-100/60 dark:border-blue-800">
                        <div className="space-y-1">
                          <Label className="text-[10.5px] font-bold text-slate-700 dark:text-slate-200 block">Jenis Font Kop</Label>
                          <select
                            value={editingTemplate.layout.header.fontFamily || 'Cinzel'}
                            onChange={(e) => setEditingTemplate(prev => ({
                              ...prev,
                              layout: {
                                ...prev.layout,
                                header: { ...prev.layout.header, fontFamily: e.target.value }
                              }
                            }))}
                            className="w-full text-xs h-8 px-2 bg-white dark:bg-card border border-slate-200 dark:border-border rounded-md text-slate-800 dark:text-slate-100 font-medium focus:ring-1 focus:ring-blue-500"
                          >
                            <option value="Cinzel">Cinzel (Klasik / Serif Elegan)</option>
                            <option value="Inter">Inter (Modern Clean Sans)</option>
                            <option value="Playfair Display">Playfair Display (Serif Mewah)</option>
                            <option value="Montserrat">Montserrat (Geometric Sans)</option>
                            <option value="Plus Jakarta Sans">Plus Jakarta Sans (Formal Modern)</option>
                            <option value="Merriweather">Merriweather (Editorial Serif)</option>
                            <option value="Amiri">Amiri (Nuansa Arabesque)</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Jarak Antar Baris (Line Spacing)</span>
                            <span className="font-mono text-blue-700 dark:text-blue-400">
                              {(editingTemplate.layout.header.lineSpacing !== undefined ? editingTemplate.layout.header.lineSpacing : 1.5).toFixed(1)}px
                            </span>
                          </div>
                          <input 
                            type="range" 
                            min="0" 
                            max="6" 
                            step="0.5"
                            value={editingTemplate.layout.header.lineSpacing !== undefined ? editingTemplate.layout.header.lineSpacing : 1.5}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  header: { ...prev.layout.header, lineSpacing: val }
                                }
                              }));
                            }}
                            className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                          />
                        </div>
                      </div>

                      {/* Header Font Sizes (Lembaga, Ponpes, Lokasi) */}
                      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-blue-100/60 dark:border-blue-800">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Uk. Lembaga</span>
                            <span className="font-mono text-blue-700 dark:text-blue-400">
                              {(editingTemplate.layout.header.institutionFontSize || 9.5).toFixed(1)}px
                            </span>
                          </div>
                          <input 
                            type="range" 
                            min="6.5" 
                            max="13" 
                            step="0.2"
                            value={editingTemplate.layout.header.institutionFontSize || 9.5}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  header: { ...prev.layout.header, institutionFontSize: val }
                                }
                              }));
                            }}
                            className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Uk. Subtitle</span>
                            <span className="font-mono text-blue-700 dark:text-blue-400">
                              {(editingTemplate.layout.header.subtitleFontSize || 5.5).toFixed(1)}px
                            </span>
                          </div>
                          <input 
                            type="range" 
                            min="4" 
                            max="8" 
                            step="0.2"
                            value={editingTemplate.layout.header.subtitleFontSize || 5.5}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  header: { ...prev.layout.header, subtitleFontSize: val }
                                }
                              }));
                            }}
                            className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Uk. Lokasi</span>
                            <span className="font-mono text-blue-700 dark:text-blue-400">
                              {(editingTemplate.layout.header.locationFontSize || 5.2).toFixed(1)}px
                            </span>
                          </div>
                          <input 
                            type="range" 
                            min="4" 
                            max="7.5" 
                            step="0.2"
                            value={editingTemplate.layout.header.locationFontSize || 5.2}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  header: { ...prev.layout.header, locationFontSize: val }
                                }
                              }));
                            }}
                            className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                          />
                        </div>
                      </div>

                      {/* Header Custom Colors */}
                      <div className="grid grid-cols-3 gap-2 pt-1 border-t border-blue-100/60 dark:border-blue-800">
                        <div className="space-y-1">
                          <Label className="text-[9.5px] font-medium text-slate-600 dark:text-slate-300 block">Warna Subtitle</Label>
                          <div className="flex items-center gap-1.5">
                            <input 
                              type="color" 
                              value={editingTemplate.layout.header.colorSubtitle || editingTemplate.accentColor || '#2d6a4f'}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    header: { ...prev.layout.header, colorSubtitle: val }
                                  }
                                }));
                              }}
                              className="w-6 h-6 rounded border cursor-pointer p-0"
                            />
                            <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 truncate">
                              {editingTemplate.layout.header.colorSubtitle || editingTemplate.accentColor}
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[9.5px] font-medium text-slate-600 dark:text-slate-300 block">Warna Lembaga</Label>
                          <div className="flex items-center gap-1.5">
                            <input 
                              type="color" 
                              value={editingTemplate.layout.header.colorInstitution || editingTemplate.primaryTextColor || '#1b4332'}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    header: { ...prev.layout.header, colorInstitution: val }
                                  }
                                }));
                              }}
                              className="w-6 h-6 rounded border cursor-pointer p-0"
                            />
                            <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 truncate">
                              {editingTemplate.layout.header.colorInstitution || editingTemplate.primaryTextColor}
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[9.5px] font-medium text-slate-600 dark:text-slate-300 block">Warna Lokasi</Label>
                          <div className="flex items-center gap-1.5">
                            <input 
                              type="color" 
                              value={editingTemplate.layout.header.colorLocation || editingTemplate.secondaryTextColor || '#40916c'}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    header: { ...prev.layout.header, colorLocation: val }
                                  }
                                }));
                              }}
                              className="w-6 h-6 rounded border cursor-pointer p-0"
                            />
                            <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 truncate">
                              {editingTemplate.layout.header.colorLocation || editingTemplate.secondaryTextColor}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Outline / Stroke Teks Kop */}
                      <div className="pt-2 border-t border-blue-100/80 dark:border-blue-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-[10.5px] font-bold text-blue-900 dark:text-blue-100 flex items-center gap-1.5">
                            <Sparkles className="w-3 h-3 text-blue-700 dark:text-blue-400" />
                            Garis Tepi / Line Teks Kop (Agar Font Jelas di Background Sama)
                          </Label>
                          <span className="font-mono text-[10px] text-blue-700 dark:text-blue-400 font-bold">
                            {(editingTemplate.layout.header.strokeWidth || 0).toFixed(1)}px
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 items-center">
                          <div className="col-span-2 space-y-1">
                            <input 
                              type="range" 
                              min="0" 
                              max="2.5" 
                              step="0.2"
                              value={editingTemplate.layout.header.strokeWidth || 0}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    header: { ...prev.layout.header, strokeWidth: val }
                                  }
                                }));
                              }}
                              className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                            />
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    header: { ...prev.layout.header, strokeWidth: 0 }
                                  }
                                }))}
                                className={`px-1.5 py-0.5 text-[8.5px] font-bold rounded border ${
                                  !editingTemplate.layout.header.strokeWidth
                                    ? 'bg-blue-700 text-white'
                                    : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                Tanpa (0)
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    header: { 
                                      ...prev.layout.header, 
                                      strokeWidth: 0.8,
                                      strokeColor: prev.layout.header.strokeColor || '#ffffff'
                                    }
                                  }
                                }))}
                                className={`px-1.5 py-0.5 text-[8.5px] font-bold rounded border ${
                                  editingTemplate.layout.header.strokeWidth === 0.8
                                    ? 'bg-blue-700 text-white'
                                    : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                Tipis (0.8px)
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    header: { 
                                      ...prev.layout.header, 
                                      strokeWidth: 1.4,
                                      strokeColor: prev.layout.header.strokeColor || '#ffffff'
                                    }
                                  }
                                }))}
                                className={`px-1.5 py-0.5 text-[8.5px] font-bold rounded border ${
                                  editingTemplate.layout.header.strokeWidth === 1.4
                                    ? 'bg-blue-700 text-white'
                                    : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                Tebal (1.4px)
                              </button>
                            </div>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[9px] font-medium text-slate-600 dark:text-slate-300 block truncate">Warna Line</Label>
                            <div className="flex items-center gap-1">
                              <input 
                                type="color" 
                                value={editingTemplate.layout.header.strokeColor || '#ffffff'}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      header: { ...prev.layout.header, strokeColor: val }
                                    }
                                  }));
                                }}
                                className="w-6 h-6 rounded border cursor-pointer p-0"
                              />
                              <span className="text-[9px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                {editingTemplate.layout.header.strokeColor || '#ffffff'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 2. Data Santri (Nama, NISN, Kelas) & Dynamic Layout */}
                    <div className="space-y-4 bg-purple-50/40 dark:bg-purple-950/30 p-3.5 rounded-xl border border-purple-100 dark:border-purple-800">
                      <div className="border-b border-purple-100/80 dark:border-purple-800 pb-2 flex items-center justify-between">
                        <span className="text-[11px] font-bold text-purple-900 dark:text-purple-100 uppercase tracking-wider flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-purple-700 dark:text-purple-300" />
                          2. Data Santri (Nama, NISN, Kelas, ID Santri) & Tata Letak Dinamis
                        </span>
                      </div>

                      {/* SUB-SECTION 1: POSISI BLOK & ALIGNMENT */}
                      <div className="bg-white dark:bg-card p-3 rounded-xl border border-purple-100/80 dark:border-purple-800 space-y-2.5 shadow-xs">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-1.5">
                          <Label className="text-[11px] font-bold text-purple-950 flex items-center gap-1.5">
                            <span>📌 Posisi Blok Data & Perataan (Alignment)</span>
                          </Label>
                          <div className="flex items-center gap-1">
                            {(['left', 'center', 'right'] as const).map(align => (
                              <button
                                key={align}
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    info: { ...prev.layout.info, textAlign: align }
                                  }
                                }))}
                                className={`px-2 py-0.5 text-[9px] font-bold rounded capitalize transition-all ${
                                  (editingTemplate.layout.info.textAlign || 'left') === align
                                    ? 'bg-purple-700 text-white'
                                    : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                                }`}
                              >
                                {align === 'left' ? 'Kiri' : align === 'center' ? 'Tengah' : 'Kanan'}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10.5px] font-medium text-slate-700 dark:text-slate-200">
                              <span>Posisi X (Geser Horisontal)</span>
                              <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">{editingTemplate.layout.info.x}px</span>
                            </div>
                            <input 
                              type="range" 
                              min="0" 
                              max="220" 
                              value={editingTemplate.layout.info.x}
                              onChange={(e) => setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  info: { ...prev.layout.info, x: parseInt(e.target.value) }
                                }
                              }))}
                              className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                            />
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10.5px] font-medium text-slate-700 dark:text-slate-200">
                              <span>Posisi Y (Geser Vertikal)</span>
                              <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">{editingTemplate.layout.info.y}px</span>
                            </div>
                            <input 
                              type="range" 
                              min="10" 
                              max="160" 
                              value={editingTemplate.layout.info.y}
                              onChange={(e) => setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  info: { ...prev.layout.info, y: parseInt(e.target.value) }
                                }
                              }))}
                              className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                            />
                          </div>
                        </div>
                      </div>

                      {/* SUB-SECTION 2: LABEL ATAS ("NAMA SANTRI") */}
                      <div className="bg-white dark:bg-card p-3 rounded-xl border border-purple-100/80 dark:border-purple-800 space-y-2.5 shadow-xs">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-1.5">
                          <Label className="text-[11px] font-bold text-purple-950 flex items-center gap-1.5">
                            <span>🏷️ Label Atas Nama ("NAMA SANTRI")</span>
                          </Label>
                          <div className="flex items-center gap-2">
                            <label className="text-[10px] font-medium text-slate-600 dark:text-slate-300 flex items-center gap-1 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={editingTemplate.layout.info.showNameLabel !== false}
                                onChange={(e) => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    info: { ...prev.layout.info, showNameLabel: e.target.checked }
                                  }
                                }))}
                                className="rounded text-purple-700 dark:text-purple-400"
                              />
                              Tampilkan
                            </label>
                          </div>
                        </div>

                        {editingTemplate.layout.info.showNameLabel !== false && (
                          <div className="space-y-2.5">
                            <div className="grid grid-cols-2 gap-3">
                              <div className="space-y-1">
                                <Label className="text-[10px] font-medium text-slate-600 dark:text-slate-300 block">Teks Label Atas</Label>
                                <input
                                  type="text"
                                  value={editingTemplate.layout.info.nameLabelText || 'NAMA SANTRI'}
                                  onChange={(e) => setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      info: { ...prev.layout.info, nameLabelText: e.target.value }
                                    }
                                  }))}
                                  className="w-full text-xs h-7 px-2 bg-slate-50 dark:bg-muted/50 border border-slate-200 dark:border-border rounded text-slate-800 dark:text-slate-100 uppercase font-semibold"
                                  placeholder="NAMA SANTRI"
                                />
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[10px] font-medium text-slate-600 dark:text-slate-300 block">Warna Label Atas</Label>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    type="color"
                                    value={editingTemplate.layout.info.colorNameLabel || editingTemplate.layout.info.colorLabel || editingTemplate.secondaryTextColor || '#40916c'}
                                    onChange={(e) => setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        info: { ...prev.layout.info, colorNameLabel: e.target.value }
                                      }
                                    }))}
                                    className="w-6 h-6 rounded border cursor-pointer p-0"
                                  />
                                  <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300">
                                    {editingTemplate.layout.info.colorNameLabel || editingTemplate.layout.info.colorLabel || editingTemplate.secondaryTextColor || '#40916c'}
                                  </span>
                                </div>
                              </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100 dark:border-border">
                              <div className="space-y-1">
                                <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                                  <span>Ukuran Font Label Atas</span>
                                  <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">
                                    {(editingTemplate.layout.info.nameLabelFontSize || 5.0).toFixed(1)}px
                                  </span>
                                </div>
                                <input 
                                  type="range" 
                                  min="3.5" 
                                  max="9.0" 
                                  step="0.2"
                                  value={editingTemplate.layout.info.nameLabelFontSize || 5.0}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value);
                                    setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        info: { ...prev.layout.info, nameLabelFontSize: val }
                                      }
                                    }));
                                  }}
                                  className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                                />
                              </div>
                              <div className="space-y-1">
                                <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                                  <span>Jarak Spasi ke Nama (Bawah)</span>
                                  <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">
                                    {(editingTemplate.layout.info.nameLabelGapBottom !== undefined ? editingTemplate.layout.info.nameLabelGapBottom : 1.0).toFixed(1)}px
                                  </span>
                                </div>
                                <input 
                                  type="range" 
                                  min="0" 
                                  max="15" 
                                  step="0.5"
                                  value={editingTemplate.layout.info.nameLabelGapBottom !== undefined ? editingTemplate.layout.info.nameLabelGapBottom : 1.0}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value);
                                    setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        info: { ...prev.layout.info, nameLabelGapBottom: val }
                                      }
                                    }));
                                  }}
                                  className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                                />
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* SUB-SECTION 3: NAMA SANTRI */}
                      <div className="bg-white dark:bg-card p-3 rounded-xl border border-purple-100/80 dark:border-purple-800 space-y-2.5 shadow-xs">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-1.5">
                          <Label className="text-[11px] font-bold text-purple-950 flex items-center gap-1.5">
                            <span>👤 Nama Santri (Teks, Font & Jarak Spasi)</span>
                          </Label>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  info: { ...prev.layout.info, nameUppercase: true }
                                }
                              }))}
                              className={`px-2 py-0.5 text-[9px] font-bold rounded transition-all ${
                                editingTemplate.layout.info.nameUppercase !== false
                                  ? 'bg-purple-700 text-white'
                                  : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                              }`}
                            >
                              KAPITAL
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  info: { ...prev.layout.info, nameUppercase: false }
                                }
                              }))}
                              className={`px-2 py-0.5 text-[9px] font-semibold rounded transition-all ${
                                editingTemplate.layout.info.nameUppercase === false
                                  ? 'bg-purple-700 text-white'
                                  : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                              }`}
                            >
                              Sesuai Asli
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <Label className="text-[10px] font-medium text-slate-600 dark:text-slate-300 block">Jenis Font Nama</Label>
                            <select
                              value={editingTemplate.layout.info.fontFamily || 'Cinzel'}
                              onChange={(e) => setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  info: { ...prev.layout.info, fontFamily: e.target.value }
                                }
                              }))}
                              className="w-full text-xs h-8 px-2 bg-white dark:bg-card border border-slate-200 dark:border-border rounded-md text-slate-800 dark:text-slate-100 font-medium focus:ring-1 focus:ring-purple-500"
                            >
                              <option value="Cinzel">Cinzel (Klasik / Serif Elegan)</option>
                              <option value="Inter">Inter (Modern Clean Sans)</option>
                              <option value="Playfair Display">Playfair Display (Serif Mewah)</option>
                              <option value="Montserrat">Montserrat (Geometric Sans)</option>
                              <option value="Plus Jakarta Sans">Plus Jakarta Sans (Formal Modern)</option>
                              <option value="Merriweather">Merriweather (Editorial Serif)</option>
                              <option value="Amiri">Amiri (Nuansa Arabesque)</option>
                            </select>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[10px] font-medium text-slate-600 dark:text-slate-300 block">Warna Nama Santri</Label>
                            <div className="flex items-center gap-1.5">
                              <input
                                type="color"
                                value={editingTemplate.layout.info.colorName || editingTemplate.primaryTextColor || '#1b4332'}
                                onChange={(e) => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    info: { ...prev.layout.info, colorName: e.target.value }
                                  }
                                }))}
                                className="w-6 h-6 rounded border cursor-pointer p-0"
                              />
                              <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300">
                                {editingTemplate.layout.info.colorName || editingTemplate.primaryTextColor || '#1b4332'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Sliders Ukuran Font Nama, Jarak Atas, Jarak Bawah ke Garis */}
                        <div className="grid grid-cols-3 gap-2.5 pt-1 border-t border-slate-100 dark:border-border">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                              <span>Uk. Huruf Nama</span>
                              <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">
                                {(editingTemplate.layout.info.nameFontSize || 9.5).toFixed(1)}px
                              </span>
                            </div>
                            <input 
                              type="range" 
                              min="7.0" 
                              max="16.0" 
                              step="0.2"
                              value={editingTemplate.layout.info.nameFontSize || 9.5}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    info: { ...prev.layout.info, nameFontSize: val }
                                  }
                                }));
                              }}
                              className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                              <span>Jarak Atas Nama</span>
                              <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">
                                {(editingTemplate.layout.info.nameGapTop !== undefined ? editingTemplate.layout.info.nameGapTop : 1.0).toFixed(1)}px
                              </span>
                            </div>
                            <input 
                              type="range" 
                              min="0" 
                              max="12" 
                              step="0.5"
                              value={editingTemplate.layout.info.nameGapTop !== undefined ? editingTemplate.layout.info.nameGapTop : 1.0}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    info: { ...prev.layout.info, nameGapTop: val }
                                  }
                                }));
                              }}
                              className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                              <span>Jarak ke Garis (Bawah)</span>
                              <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">
                                {(editingTemplate.layout.info.nameGapBottom !== undefined ? editingTemplate.layout.info.nameGapBottom : (editingTemplate.layout.info.dividerSpacing ?? 3.5)).toFixed(1)}px
                              </span>
                            </div>
                            <input 
                              type="range" 
                              min="0" 
                              max="20" 
                              step="0.5"
                              value={editingTemplate.layout.info.nameGapBottom !== undefined ? editingTemplate.layout.info.nameGapBottom : (editingTemplate.layout.info.dividerSpacing ?? 3.5)}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    info: { ...prev.layout.info, nameGapBottom: val, dividerSpacing: val }
                                  }
                                }));
                              }}
                              className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                            />
                          </div>
                        </div>

                        {/* Outline / Stroke Nama Santri */}
                        <div className="pt-2 border-t border-slate-100 dark:border-border space-y-1.5">
                          <div className="flex items-center justify-between">
                            <Label className="text-[10px] font-bold text-purple-900 dark:text-purple-100 flex items-center gap-1">
                              <Sparkles className="w-3 h-3 text-purple-700 dark:text-purple-400" />
                              Line Tepi Huruf Nama (Outline Kontras)
                            </Label>
                            <span className="font-mono text-[10px] text-purple-700 dark:text-purple-300 font-bold">
                              {(editingTemplate.layout.info.nameStrokeWidth || 0).toFixed(1)}px
                            </span>
                          </div>
                          <div className="grid grid-cols-3 gap-2 items-center">
                            <div className="col-span-2 space-y-1">
                              <input 
                                type="range" 
                                min="0" 
                                max="2.5" 
                                step="0.2"
                                value={editingTemplate.layout.info.nameStrokeWidth || 0}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      info: { ...prev.layout.info, nameStrokeWidth: val }
                                    }
                                  }));
                                }}
                                className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                              />
                            </div>
                            <div className="flex items-center gap-1.5">
                              <input 
                                type="color" 
                                value={editingTemplate.layout.info.nameStrokeColor || '#ffffff'}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      info: { ...prev.layout.info, nameStrokeColor: val }
                                    }
                                  }));
                                }}
                                className="w-6 h-6 rounded border cursor-pointer p-0"
                              />
                              <span className="text-[9px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                {editingTemplate.layout.info.nameStrokeColor || '#ffffff'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* SUB-SECTION 4: GARIS PEMBATAS (DIVIDER) */}
                      <div className="bg-white dark:bg-card p-3 rounded-xl border border-purple-100/80 dark:border-purple-800 space-y-2.5 shadow-xs">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-1.5">
                          <Label className="text-[11px] font-bold text-purple-950 flex items-center gap-1.5">
                            <span>➖ Garis Pembatas (Divider) Nama Santri</span>
                          </Label>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  info: { 
                                    ...prev.layout.info, 
                                    dividerWidthMode: 'auto' 
                                  }
                                }
                              }))}
                              className={`px-2 py-0.5 text-[8.5px] font-bold rounded border transition-colors ${
                                (editingTemplate.layout.info.dividerWidthMode || 'auto') === 'auto'
                                  ? 'bg-purple-700 text-white border-purple-700'
                                  : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border-slate-200 dark:border-border hover:bg-slate-50 dark:hover:bg-muted/50'
                              }`}
                            >
                              ⚡ Auto Panjang Nama
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  info: { 
                                    ...prev.layout.info, 
                                    dividerWidthMode: 'full' 
                                  }
                                }
                              }))}
                              className={`px-2 py-0.5 text-[8.5px] font-bold rounded border transition-colors ${
                                editingTemplate.layout.info.dividerWidthMode === 'full'
                                  ? 'bg-purple-700 text-white border-purple-700'
                                  : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border-slate-200 dark:border-border hover:bg-slate-50 dark:hover:bg-muted/50'
                              }`}
                            >
                              Lebar Penuh (90%)
                            </button>
                          </div>
                        </div>

                        {/* Pilihan Gaya Garis */}
                        <div className="space-y-1">
                          <Label className="text-[9.5px] font-semibold text-purple-900 dark:text-purple-100 block">Pilihan Bentuk / Gaya Garis</Label>
                          <div className="grid grid-cols-5 gap-1">
                            {[
                              { id: 'dotted', label: '• Titik (Dot)' },
                              { id: 'solid', label: '— Lurus' },
                              { id: 'dashed', label: '-- Strip' },
                              { id: 'double', label: '═ Ganda' },
                              { id: 'none', label: '✕ Tanpa' },
                            ].map(styleOpt => (
                              <button
                                key={styleOpt.id}
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    info: { 
                                      ...prev.layout.info, 
                                      dividerStyle: styleOpt.id as any 
                                    }
                                  }
                                }))}
                                className={`px-1.5 py-1 text-[8.5px] font-bold rounded border text-center transition-all ${
                                  (editingTemplate.layout.info.dividerStyle || 'dotted') === styleOpt.id
                                    ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                                    : 'bg-white dark:bg-card text-slate-700 dark:text-slate-200 border-slate-200 dark:border-border hover:bg-purple-50 dark:hover:bg-purple-950/40'
                                }`}
                              >
                                {styleOpt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {(editingTemplate.layout.info.dividerStyle || 'dotted') !== 'none' && (
                          <div className="grid grid-cols-3 gap-2.5 items-center pt-1 border-t border-slate-100 dark:border-border">
                            <div className="space-y-1">
                              <div className="flex justify-between text-[9px] font-medium text-slate-700 dark:text-slate-200">
                                <span>Ketebalan Garis</span>
                                <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">
                                  {(editingTemplate.layout.info.dividerThickness || 1.5).toFixed(1)}px
                                </span>
                              </div>
                              <input 
                                type="range" 
                                min="0.5" 
                                max="4.0" 
                                step="0.5"
                                value={editingTemplate.layout.info.dividerThickness || 1.5}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      info: { ...prev.layout.info, dividerThickness: val }
                                    }
                                  }));
                                }}
                                className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                              />
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between text-[9px] font-medium text-slate-700 dark:text-slate-200">
                                <span>Jarak Bawah ke Baris Data</span>
                                <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">
                                  {(editingTemplate.layout.info.dividerGapBottom !== undefined ? editingTemplate.layout.info.dividerGapBottom : 6.0).toFixed(1)}px
                                </span>
                              </div>
                              <input 
                                type="range" 
                                min="0" 
                                max="25" 
                                step="0.5"
                                value={editingTemplate.layout.info.dividerGapBottom !== undefined ? editingTemplate.layout.info.dividerGapBottom : 6.0}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      info: { ...prev.layout.info, dividerGapBottom: val }
                                    }
                                  }));
                                }}
                                className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                              />
                            </div>

                            <div className="space-y-1">
                              <Label className="text-[9px] font-medium text-slate-700 dark:text-slate-200 block truncate">Warna Garis</Label>
                              <div className="flex items-center gap-1">
                                <input 
                                  type="color" 
                                  value={editingTemplate.layout.info.colorDivider || editingTemplate.accentColor || '#52b788'}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        info: { ...prev.layout.info, colorDivider: val }
                                      }
                                    }));
                                  }}
                                  className="w-5 h-5 rounded border cursor-pointer p-0"
                                />
                                <span className="text-[9px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                  {editingTemplate.layout.info.colorDivider || editingTemplate.accentColor || '#52b788'}
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* SUB-SECTION 5: BARIS INFORMASI (NIS & KELAS) */}
                      <div className="bg-white dark:bg-card p-3 rounded-xl border border-purple-100/80 dark:border-purple-800 space-y-2.5 shadow-xs">
                        <div className="flex items-center justify-between border-b border-slate-100 dark:border-border pb-1.5">
                          <Label className="text-[11px] font-bold text-purple-950 flex items-center gap-1.5">
                            <span>📋 Baris Informasi Biodata (NIS & KELAS)</span>
                          </Label>
                        </div>

                        {/* Jarak Baris Data & Tinggi Baris */}
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10.5px] font-medium text-slate-700 dark:text-slate-200">
                              <span>Jarak Antar Baris (NIS ↔ KELAS)</span>
                              <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">
                                {(editingTemplate.layout.info.rowSpacing !== undefined ? editingTemplate.layout.info.rowSpacing : 3.0).toFixed(1)}px
                              </span>
                            </div>
                            <input 
                              type="range" 
                              min="0" 
                              max="15" 
                              step="0.5"
                              value={editingTemplate.layout.info.rowSpacing !== undefined ? editingTemplate.layout.info.rowSpacing : 3.0}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    info: { ...prev.layout.info, rowSpacing: val }
                                  }
                                }));
                              }}
                              className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-[10.5px] font-medium text-slate-700 dark:text-slate-200">
                              <span>Tinggi Baris (Row Height)</span>
                              <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">
                                {(editingTemplate.layout.info.rowHeight !== undefined ? editingTemplate.layout.info.rowHeight : 14.0).toFixed(1)}px
                              </span>
                            </div>
                            <input 
                              type="range" 
                              min="10" 
                              max="24" 
                              step="0.5"
                              value={editingTemplate.layout.info.rowHeight !== undefined ? editingTemplate.layout.info.rowHeight : 14.0}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    info: { ...prev.layout.info, rowHeight: val }
                                  }
                                }));
                              }}
                              className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                            />
                          </div>
                        </div>

                        {/* Lebar Kolom Label & Jarak Titik Dua */}
                        <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100 dark:border-border">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10.5px] font-medium text-slate-700 dark:text-slate-200">
                              <span>Lebar Kolom Label ("NIS", "KELAS")</span>
                              <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">
                                {(editingTemplate.layout.info.labelColWidth !== undefined ? editingTemplate.layout.info.labelColWidth : 28)}px
                              </span>
                            </div>
                            <input 
                              type="range" 
                              min="18" 
                              max="50" 
                              step="1"
                              value={editingTemplate.layout.info.labelColWidth !== undefined ? editingTemplate.layout.info.labelColWidth : 28}
                              onChange={(e) => {
                                const val = parseInt(e.target.value);
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    info: { ...prev.layout.info, labelColWidth: val }
                                  }
                                }));
                              }}
                              className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-[10.5px] font-medium text-slate-700 dark:text-slate-200">
                              <span>Jarak Spasi Titik Dua (:)</span>
                              <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">
                                {(editingTemplate.layout.info.colonGap !== undefined ? editingTemplate.layout.info.colonGap : 3)}px
                              </span>
                            </div>
                            <input 
                              type="range" 
                              min="0" 
                              max="10" 
                              step="1"
                              value={editingTemplate.layout.info.colonGap !== undefined ? editingTemplate.layout.info.colonGap : 3}
                              onChange={(e) => {
                                const val = parseInt(e.target.value);
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    info: { ...prev.layout.info, colonGap: val }
                                  }
                                }));
                              }}
                              className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                            />
                          </div>
                        </div>

                        {/* Ukuran Font & Warna Baris Data */}
                        <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-100 dark:border-border">
                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                              <span>Uk. Font Label ("NIS")</span>
                              <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">
                                {(editingTemplate.layout.info.labelFontSize || 5.2).toFixed(1)}px
                              </span>
                            </div>
                            <input 
                              type="range" 
                              min="3.5" 
                              max="9.0" 
                              step="0.2"
                              value={editingTemplate.layout.info.labelFontSize || 5.2}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    info: { ...prev.layout.info, labelFontSize: val }
                                  }
                                }));
                              }}
                              className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                            />
                          </div>

                          <div className="space-y-1">
                            <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                              <span>Uk. Font Nilai ("2526...", "MTA 2")</span>
                              <span className="font-mono text-purple-700 dark:text-purple-300 font-bold">
                                {(editingTemplate.layout.info.valueFontSize || 6.5).toFixed(1)}px
                              </span>
                            </div>
                            <input 
                              type="range" 
                              min="4.5" 
                              max="12.0" 
                              step="0.2"
                              value={editingTemplate.layout.info.valueFontSize || 6.5}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    info: { ...prev.layout.info, valueFontSize: val }
                                  }
                                }));
                              }}
                              className="w-full h-1.5 bg-purple-200 rounded-lg cursor-pointer accent-purple-700"
                            />
                          </div>
                        </div>

                        {/* Warna Label, Titik Dua & Nilai */}
                        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-border">
                          <div className="space-y-1">
                            <Label className="text-[9px] font-medium text-slate-600 dark:text-slate-300 block truncate">Warna Label</Label>
                            <div className="flex items-center gap-1">
                              <input 
                                type="color" 
                                value={editingTemplate.layout.info.colorLabel || editingTemplate.secondaryTextColor || '#40916c'}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      info: { ...prev.layout.info, colorLabel: val }
                                    }
                                  }));
                                }}
                                className="w-5 h-5 rounded border cursor-pointer p-0"
                              />
                              <span className="text-[9px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                {editingTemplate.layout.info.colorLabel || editingTemplate.secondaryTextColor || '#40916c'}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <Label className="text-[9px] font-medium text-slate-600 dark:text-slate-300 block truncate">Warna Titik Dua (:)</Label>
                            <div className="flex items-center gap-1">
                              <input 
                                type="color" 
                                value={editingTemplate.layout.info.colorColon || editingTemplate.layout.info.colorValue || editingTemplate.primaryTextColor || '#1b4332'}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      info: { ...prev.layout.info, colorColon: val }
                                    }
                                  }));
                                }}
                                className="w-5 h-5 rounded border cursor-pointer p-0"
                              />
                              <span className="text-[9px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                {editingTemplate.layout.info.colorColon || editingTemplate.layout.info.colorValue || editingTemplate.primaryTextColor || '#1b4332'}
                              </span>
                            </div>
                          </div>

                          <div className="space-y-1">
                            <Label className="text-[9px] font-medium text-slate-600 dark:text-slate-300 block truncate">Warna Nilai</Label>
                            <div className="flex items-center gap-1">
                              <input 
                                type="color" 
                                value={editingTemplate.layout.info.colorValue || editingTemplate.primaryTextColor || '#1b4332'}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      info: { ...prev.layout.info, colorValue: val }
                                    }
                                  }));
                                }}
                                className="w-5 h-5 rounded border cursor-pointer p-0"
                              />
                              <span className="text-[9px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                {editingTemplate.layout.info.colorValue || editingTemplate.primaryTextColor || '#1b4332'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 3. Logo & Kotak QR Code / Foto */}
                    <div className="space-y-3 bg-blue-50/40 dark:bg-blue-950/30 p-3 rounded-xl border border-blue-100 dark:border-blue-800">
                      <div className="border-b border-blue-100/80 dark:border-blue-800 pb-1.5 flex items-center justify-between">
                        <span className="text-[11px] font-bold text-blue-900 dark:text-blue-100 uppercase tracking-wider block">
                          3. Logo &amp; Kotak QR Code / Foto
                        </span>
                      </div>

                      {/* Logo Controls */}
                      <div className="space-y-2 bg-white dark:bg-card p-2.5 rounded-lg border border-blue-100 dark:border-blue-800">
                        <div className="flex items-center justify-between">
                          <span className="text-[10.5px] font-bold text-slate-700 dark:text-slate-200">Logo Ponpes</span>
                          <button
                            type="button"
                            onClick={() => setEditingTemplate(prev => ({
                              ...prev,
                              layout: {
                                ...prev.layout,
                                logo: {
                                  ...prev.layout.logo,
                                  show: prev.layout.logo.show !== false ? false : true
                                }
                              }
                            }))}
                            className={`px-2 py-0.5 text-[9.5px] font-bold rounded ${
                              editingTemplate.layout.logo.show !== false
                                ? 'bg-blue-700 text-white'
                                : 'bg-slate-200 dark:bg-muted text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {editingTemplate.layout.logo.show !== false ? 'Ditampilkan' : 'Disembunyikan (Sudah Ada di Gambar)'}
                          </button>
                        </div>

                        {editingTemplate.layout.logo.show !== false && (
                          <div className="grid grid-cols-3 gap-2 pt-1">
                            <div className="space-y-0.5">
                              <div className="flex justify-between text-[10px] text-slate-600 dark:text-slate-300">
                                <span>Posisi X</span>
                                <span className="font-mono">{editingTemplate.layout.logo.x}px</span>
                              </div>
                              <input 
                                type="range" 
                                min="5" 
                                max="260" 
                                value={editingTemplate.layout.logo.x}
                                onChange={(e) => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    logo: { ...prev.layout.logo, x: parseInt(e.target.value) }
                                  }
                                }))}
                                className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                              />
                            </div>
                            <div className="space-y-0.5">
                              <div className="flex justify-between text-[10px] text-slate-600 dark:text-slate-300">
                                <span>Posisi Y</span>
                                <span className="font-mono">{editingTemplate.layout.logo.y}px</span>
                              </div>
                              <input 
                                type="range" 
                                min="2" 
                                max="80" 
                                value={editingTemplate.layout.logo.y}
                                onChange={(e) => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    logo: { ...prev.layout.logo, y: parseInt(e.target.value) }
                                  }
                                }))}
                                className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                              />
                            </div>
                            <div className="space-y-0.5">
                              <div className="flex justify-between text-[10px] text-slate-600 dark:text-slate-300">
                                <span>Ukuran Logo</span>
                                <span className="font-mono">{editingTemplate.layout.logo.w || 38}px</span>
                              </div>
                              <input 
                                type="range" 
                                min="20" 
                                max="70" 
                                value={editingTemplate.layout.logo.w || 38}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value);
                                  setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      logo: { ...prev.layout.logo, w: val, h: val }
                                    }
                                  }));
                                }}
                                className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* QR Box Controls */}
                      <div className="space-y-2.5 bg-white dark:bg-card p-2.5 rounded-lg border border-blue-100 dark:border-blue-800">
                        <div className="flex items-center justify-between">
                          <span className="text-[10.5px] font-bold text-slate-700 dark:text-slate-200">Kotak QR Code / Foto</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  qr: {
                                    ...prev.layout.qr,
                                    useBorder: true
                                  }
                                }
                              }))}
                              className={`px-2 py-0.5 text-[9.5px] font-bold rounded ${
                                editingTemplate.layout.qr.useBorder !== false
                                  ? 'bg-blue-700 text-white'
                                  : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border'
                              }`}
                            >
                              Pakai Bingkai Kotak
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  qr: {
                                    ...prev.layout.qr,
                                    useBorder: false
                                  }
                                }
                              }))}
                              className={`px-2 py-0.5 text-[9.5px] font-bold rounded ${
                                editingTemplate.layout.qr.useBorder === false
                                  ? 'bg-blue-700 text-white'
                                  : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border'
                              }`}
                              title="Pilih ini jika gambar background Anda sudah memiliki kotak foto abu-abu sendiri"
                            >
                              Tanpa Bingkai (Pas Gambar)
                            </button>
                          </div>
                        </div>

                        {/* Posisi & Ukuran Kotak QR */}
                        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 dark:border-border">
                          <div className="space-y-0.5">
                            <div className="flex justify-between text-[10px] text-slate-600 dark:text-slate-300">
                              <span>Posisi X</span>
                              <span className="font-mono">{editingTemplate.layout.qr.x}px</span>
                            </div>
                            <input 
                              type="range" 
                              min="5" 
                              max="250" 
                              value={editingTemplate.layout.qr.x}
                              onChange={(e) => setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  qr: { ...prev.layout.qr, x: parseInt(e.target.value) }
                                }
                              }))}
                              className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                            />
                          </div>
                          <div className="space-y-0.5">
                            <div className="flex justify-between text-[10px] text-slate-600 dark:text-slate-300">
                              <span>Posisi Y</span>
                              <span className="font-mono">{editingTemplate.layout.qr.y}px</span>
                            </div>
                            <input 
                              type="range" 
                              min="10" 
                              max="130" 
                              value={editingTemplate.layout.qr.y}
                              onChange={(e) => setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  qr: { ...prev.layout.qr, y: parseInt(e.target.value) }
                                }
                              }))}
                              className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                            />
                          </div>
                        </div>

                        {/* Lebar, Tinggi, & Radius Kotak */}
                        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-border">
                          <div className="space-y-0.5">
                            <div className="flex justify-between text-[10px] text-slate-600 dark:text-slate-300">
                              <span>Lebar (W)</span>
                              <span className="font-mono">{editingTemplate.layout.qr.w || 64}px</span>
                            </div>
                            <input 
                              type="range" 
                              min="40" 
                              max="110" 
                              value={editingTemplate.layout.qr.w || 64}
                              onChange={(e) => setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  qr: { ...prev.layout.qr, w: parseInt(e.target.value) }
                                }
                              }))}
                              className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                            />
                          </div>
                          <div className="space-y-0.5">
                            <div className="flex justify-between text-[10px] text-slate-600 dark:text-slate-300">
                              <span>Tinggi (H)</span>
                              <span className="font-mono">{editingTemplate.layout.qr.h || 64}px</span>
                            </div>
                            <input 
                              type="range" 
                              min="40" 
                              max="110" 
                              value={editingTemplate.layout.qr.h || 64}
                              onChange={(e) => setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  qr: { ...prev.layout.qr, h: parseInt(e.target.value) }
                                }
                              }))}
                              className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                            />
                          </div>
                          <div className="space-y-0.5">
                            <div className="flex justify-between text-[10px] text-slate-600 dark:text-slate-300">
                              <span>Sudut Kotak (Tajam/Tumpul)</span>
                              <span className="font-mono text-blue-700 dark:text-blue-300 font-bold">{editingTemplate.layout.qr.borderRadius !== undefined ? editingTemplate.layout.qr.borderRadius : 7}px</span>
                            </div>
                            <input 
                              type="range" 
                              min="0" 
                              max="24" 
                              value={editingTemplate.layout.qr.borderRadius !== undefined ? editingTemplate.layout.qr.borderRadius : 7}
                              onChange={(e) => setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  qr: { ...prev.layout.qr, borderRadius: parseInt(e.target.value) }
                                }
                              }))}
                              className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                            />
                            <div className="flex items-center gap-1 pt-0.5">
                              <button
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    qr: { ...prev.layout.qr, borderRadius: 0 }
                                  }
                                }))}
                                className={`flex-1 py-0.5 text-[8.5px] font-bold rounded border ${
                                  editingTemplate.layout.qr.borderRadius === 0
                                    ? 'bg-blue-700 text-white'
                                    : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                Tajam
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    qr: { ...prev.layout.qr, borderRadius: 7 }
                                  }
                                }))}
                                className={`flex-1 py-0.5 text-[8.5px] font-bold rounded border ${
                                  (editingTemplate.layout.qr.borderRadius === undefined || editingTemplate.layout.qr.borderRadius === 7)
                                    ? 'bg-blue-700 text-white'
                                    : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                Standar
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    qr: { ...prev.layout.qr, borderRadius: 14 }
                                  }
                                }))}
                                className={`flex-1 py-0.5 text-[8.5px] font-bold rounded border ${
                                  editingTemplate.layout.qr.borderRadius === 14
                                    ? 'bg-blue-700 text-white'
                                    : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                Tumpul
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Warna Garis Bingkai Kotak */}
                        {editingTemplate.layout.qr.useBorder !== false && (
                          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-100 dark:border-border">
                            <div className="space-y-1">
                              <Label className="text-[9px] font-medium text-slate-600 dark:text-slate-300 block truncate">Warna Garis Bingkai</Label>
                              <div className="flex items-center gap-1.5">
                                <input 
                                  type="color" 
                                  value={editingTemplate.layout.qr.borderColor || editingTemplate.accentColor || '#52b788'}
                                  onChange={(e) => setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      qr: { ...prev.layout.qr, borderColor: e.target.value }
                                    }
                                  }))}
                                  className="w-5 h-5 rounded border cursor-pointer p-0"
                                />
                                <span className="text-[9.5px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                  {editingTemplate.layout.qr.borderColor || editingTemplate.accentColor}
                                </span>
                              </div>
                            </div>
                            <div className="space-y-0.5">
                              <div className="flex justify-between text-[9.5px] text-slate-600 dark:text-slate-300">
                                <span>Tebal Garis</span>
                                <span className="font-mono">{editingTemplate.layout.qr.borderWidth !== undefined ? editingTemplate.layout.qr.borderWidth : 1.5}px</span>
                              </div>
                              <input 
                                type="range" 
                                min="0.5" 
                                max="4" 
                                step="0.5"
                                value={editingTemplate.layout.qr.borderWidth !== undefined ? editingTemplate.layout.qr.borderWidth : 1.5}
                                onChange={(e) => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    qr: { ...prev.layout.qr, borderWidth: parseFloat(e.target.value) }
                                  }
                                }))}
                                className="w-full h-1.5 bg-blue-200 rounded-lg cursor-pointer accent-blue-600"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* 4. Footer Settings (Bagian Bawah Kartu) */}
                    <div className="space-y-3 bg-amber-50/40 dark:bg-amber-950/30 p-3 rounded-xl border border-amber-100 dark:border-amber-800">
                      <div className="flex items-center justify-between border-b border-amber-100/80 dark:border-amber-800 pb-1.5">
                        <span className="text-[11px] font-bold text-amber-900 dark:text-amber-100 uppercase tracking-wider block">
                          4. Footer &amp; Pita Bawah Kartu
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingTemplate(prev => ({
                              ...prev,
                              layout: {
                                ...prev.layout,
                                footer: {
                                  ...prev.layout.footer,
                                  show: prev.layout.footer.show !== false ? false : true
                                }
                              }
                            }))}
                            className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                              editingTemplate.layout.footer.show !== false
                                ? 'bg-amber-700 text-white'
                                : 'bg-slate-200 dark:bg-muted text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {editingTemplate.layout.footer.show !== false ? 'Ditampilkan' : 'Disembunyikan'}
                          </button>
                        </div>
                      </div>

                      {editingTemplate.layout.footer.show !== false && (
                        <div className="space-y-3.5">
                          {/* KALIMAT 1: TEKS KIRI FOOTER */}
                          {/* PILIHAN MODE PENATAAN FOOTER */}
                          <div className="bg-amber-50/80 dark:bg-amber-950/30 p-2.5 rounded-lg border border-amber-200 dark:border-amber-800 flex flex-col sm:flex-row items-center justify-between gap-2">
                            <div>
                              <span className="text-[11px] font-bold text-amber-950 block">Mode Penataan Posisi Footer:</span>
                              <span className="text-[9.5px] text-amber-800 dark:text-amber-200 block">
                                {editingTemplate.layout.footer.positionMode === 'free' 
                                  ? 'Mode Bebas: Anda dapat menggeser X & Y teks kiri dan kanan ke mana saja di dalam kartu.' 
                                  : 'Mode Pita Otomatis: Teks terpasang rapi di kiri & kanan pita bar dengan slider geser individual.'}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    footer: {
                                      ...prev.layout.footer,
                                      positionMode: 'auto'
                                    }
                                  }
                                }))}
                                className={`px-2.5 py-1 text-[10px] font-bold rounded border ${
                                  editingTemplate.layout.footer.positionMode !== 'free'
                                    ? 'bg-amber-700 text-white border-amber-800 shadow-sm'
                                    : 'bg-white dark:bg-card text-slate-700 dark:text-slate-200 border-slate-300 dark:border-border'
                                }`}
                              >
                                ↔️ Auto Flex Bar
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    footer: {
                                      ...prev.layout.footer,
                                      positionMode: 'free'
                                    }
                                  }
                                }))}
                                className={`px-2.5 py-1 text-[10px] font-bold rounded border ${
                                  editingTemplate.layout.footer.positionMode === 'free'
                                    ? 'bg-amber-700 text-white border-amber-800 shadow-sm'
                                    : 'bg-white dark:bg-card text-slate-700 dark:text-slate-200 border-slate-300 dark:border-border'
                                }`}
                              >
                                🎯 Geser Bebas (X & Y)
                              </button>
                            </div>
                          </div>

                          {/* KALIMAT 1: TEKS KIRI FOOTER */}
                          <div className="bg-slate-50 dark:bg-muted/50 p-3 rounded-lg border border-amber-200 dark:border-amber-800 space-y-3">
                            <div className="flex items-center justify-between border-b border-amber-100 dark:border-amber-800 pb-1.5">
                              <span className="text-[11px] font-bold text-amber-900 dark:text-amber-100 flex items-center gap-1.5">
                                <span>📝</span> Kalimat 1 (Teks Kiri / Utama)
                              </span>
                              <button
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    footer: {
                                      ...prev.layout.footer,
                                      showLeftText: prev.layout.footer?.showLeftText !== false ? false : true
                                    }
                                  }
                                }))}
                                className={`px-2 py-0.5 text-[9.5px] font-bold rounded border ${
                                  editingTemplate.layout.footer.showLeftText !== false
                                    ? 'bg-amber-600 text-white border-amber-700'
                                    : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border-slate-300 dark:border-border'
                                }`}
                              >
                                {editingTemplate.layout.footer.showLeftText !== false ? '✓ Aktif' : '✕ Sembunyi'}
                              </button>
                            </div>

                            {editingTemplate.layout.footer.showLeftText !== false && (
                              <div className="space-y-2.5">
                                <div className="space-y-1">
                                  <Label className="text-[10px] font-medium text-slate-700 dark:text-slate-200 block">Isi Teks Kalimat 1:</Label>
                                  <Input
                                    value={editingTemplate.layout.footer.text !== undefined ? editingTemplate.layout.footer.text : 'KARTU IDENTITAS RESMI SANTRI'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTemplate(prev => ({
                                        ...prev,
                                        layout: {
                                          ...prev.layout,
                                          footer: { ...prev.layout.footer, text: val }
                                        }
                                      }));
                                    }}
                                    placeholder="KARTU IDENTITAS RESMI SANTRI"
                                    className="h-7 text-xs font-semibold"
                                  />
                                </div>

                                {/* Slider Geser Posisi X & Y Kalimat 1 */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-white dark:bg-card p-2 rounded border border-amber-100 dark:border-amber-800">
                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                                      <span>Geser Posisi Horizontal (X / Dari Kiri)</span>
                                      <span className="font-mono text-amber-700 dark:text-amber-300 font-bold">
                                        {editingTemplate.layout.footer.leftTextX !== undefined ? editingTemplate.layout.footer.leftTextX : 14}px
                                      </span>
                                    </div>
                                    <input 
                                      type="range" 
                                      min="0" 
                                      max="240" 
                                      value={editingTemplate.layout.footer.leftTextX !== undefined ? editingTemplate.layout.footer.leftTextX : 14}
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value);
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            footer: { ...prev.layout.footer, leftTextX: val }
                                          }
                                        }));
                                      }}
                                      className="w-full h-1.5 bg-amber-200 rounded-lg cursor-pointer accent-amber-700"
                                    />
                                    <span className="text-[8.5px] text-slate-600 dark:text-slate-300 block">Geser ke kanan untuk menghindari benturan dengan ornamen lekukan/wave.</span>
                                  </div>

                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                                      <span>Geser Vertikal Y (Naik/Turun)</span>
                                      <span className="font-mono text-amber-700 dark:text-amber-300 font-bold">
                                        {editingTemplate.layout.footer.leftTextY || 0}px
                                      </span>
                                    </div>
                                    <input 
                                      type="range" 
                                      min="-15" 
                                      max="20" 
                                      value={editingTemplate.layout.footer.leftTextY || 0}
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value);
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            footer: { ...prev.layout.footer, leftTextY: val }
                                          }
                                        }));
                                      }}
                                      className="w-full h-1.5 bg-amber-200 rounded-lg cursor-pointer accent-amber-700"
                                    />
                                    <span className="text-[8.5px] text-slate-600 dark:text-slate-300 block">Naik (+) atau Turun (-) posisi vertikal teks.</span>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                  {/* Font Size & Align */}
                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                                      <span>Ukuran Font Teks 1</span>
                                      <span className="font-mono text-amber-700 dark:text-amber-300 font-bold">
                                        {(editingTemplate.layout.footer.leftFontSize || editingTemplate.layout.footer.fontSize || 5.2).toFixed(1)}px
                                      </span>
                                    </div>
                                    <input 
                                      type="range" 
                                      min="3.5" 
                                      max="9.0" 
                                      step="0.2"
                                      value={editingTemplate.layout.footer.leftFontSize || editingTemplate.layout.footer.fontSize || 5.2}
                                      onChange={(e) => {
                                        const val = parseFloat(e.target.value);
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            footer: { ...prev.layout.footer, leftFontSize: val }
                                          }
                                        }));
                                      }}
                                      className="w-full h-1.5 bg-amber-200 rounded-lg cursor-pointer accent-amber-700"
                                    />
                                  </div>

                                  {/* Icon Picker */}
                                  <div className="space-y-1">
                                    <Label className="text-[10px] font-medium text-slate-700 dark:text-slate-200 block">Ikon Kalimat 1:</Label>
                                    <select
                                      value={editingTemplate.layout.footer.iconType || 'shield'}
                                      onChange={(e) => {
                                        const val = e.target.value as any;
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            footer: {
                                              ...prev.layout.footer,
                                              iconType: val,
                                              showIcon: val !== 'none'
                                            }
                                          }
                                        }));
                                      }}
                                      className="w-full h-7 text-xs rounded border border-slate-300 dark:border-border bg-white dark:bg-card px-2 font-medium"
                                    >
                                      <option value="shield">🛡️ Perisai (Shield Check)</option>
                                      <option value="star">⭐ Bintang (Star)</option>
                                      <option value="sparkles">✨ Kilau (Sparkles)</option>
                                      <option value="calendar">📅 Kalender (Calendar)</option>
                                      <option value="globe">🌐 Globe (Dunia)</option>
                                      <option value="badge">🏷️ Pita Segel (Badge)</option>
                                      <option value="none">🚫 Tanpa Ikon</option>
                                    </select>
                                  </div>

                                  {/* Colors for Left Text & Icon */}
                                  <div className="grid grid-cols-2 gap-1.5">
                                    <div className="space-y-1">
                                      <Label className="text-[9px] font-medium text-slate-600 dark:text-slate-300 block truncate">Warna Teks</Label>
                                      <div className="flex items-center gap-1">
                                        <input 
                                          type="color" 
                                          value={editingTemplate.layout.footer.leftTextColor || editingTemplate.layout.footer.textColor || (editingTemplate.layout.footer.useBgColor ? '#ffffff' : editingTemplate.primaryTextColor || '#1b4332')}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            setEditingTemplate(prev => ({
                                              ...prev,
                                              layout: {
                                                ...prev.layout,
                                                footer: { ...prev.layout.footer, leftTextColor: val }
                                              }
                                            }));
                                          }}
                                          className="w-5 h-5 rounded border cursor-pointer p-0"
                                        />
                                        <Input
                                          value={editingTemplate.layout.footer.leftTextColor || editingTemplate.layout.footer.textColor || (editingTemplate.layout.footer.useBgColor ? '#ffffff' : editingTemplate.primaryTextColor || '#1b4332')}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            setEditingTemplate(prev => ({
                                              ...prev,
                                              layout: {
                                                ...prev.layout,
                                                footer: { ...prev.layout.footer, leftTextColor: val }
                                              }
                                            }));
                                          }}
                                          className="h-5 text-[9px] font-mono uppercase px-1 w-14"
                                        />
                                      </div>
                                    </div>

                                    <div className="space-y-1">
                                      <Label className="text-[9px] font-medium text-slate-600 dark:text-slate-300 block truncate">Warna Ikon</Label>
                                      <div className="flex items-center gap-1">
                                        <input 
                                          type="color" 
                                          value={editingTemplate.layout.footer.iconColor || editingTemplate.layout.footer.leftTextColor || editingTemplate.layout.footer.textColor || (editingTemplate.layout.footer.useBgColor ? '#ffffff' : editingTemplate.accentColor || '#52b788')}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            setEditingTemplate(prev => ({
                                              ...prev,
                                              layout: {
                                                ...prev.layout,
                                                footer: { ...prev.layout.footer, iconColor: val }
                                              }
                                            }));
                                          }}
                                          className="w-5 h-5 rounded border cursor-pointer p-0"
                                        />
                                        <Input
                                          value={editingTemplate.layout.footer.iconColor || editingTemplate.layout.footer.leftTextColor || editingTemplate.layout.footer.textColor || (editingTemplate.layout.footer.useBgColor ? '#ffffff' : editingTemplate.accentColor || '#52b788')}
                                          onChange={(e) => {
                                            const val = e.target.value;
                                            setEditingTemplate(prev => ({
                                              ...prev,
                                              layout: {
                                                ...prev.layout,
                                                footer: { ...prev.layout.footer, iconColor: val }
                                              }
                                            }));
                                          }}
                                          className="h-5 text-[9px] font-mono uppercase px-1 w-14"
                                        />
                                      </div>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* KALIMAT 2: TEKS KANAN FOOTER */}
                          <div className="bg-slate-50 dark:bg-muted/50 p-3 rounded-lg border border-amber-200 dark:border-amber-800 space-y-3">
                            <div className="flex items-center justify-between border-b border-amber-100 dark:border-amber-800 pb-1.5">
                              <span className="text-[11px] font-bold text-amber-900 dark:text-amber-100 flex items-center gap-1.5">
                                <span>📅</span> Kalimat 2 (Teks Kanan / Sekunder / Tahun Ajaran)
                              </span>
                              <button
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    footer: {
                                      ...prev.layout.footer,
                                      showRightText: prev.layout.footer?.showRightText !== false ? false : true
                                    }
                                  }
                                }))}
                                className={`px-2 py-0.5 text-[9.5px] font-bold rounded border ${
                                  editingTemplate.layout.footer.showRightText !== false
                                    ? 'bg-amber-600 text-white border-amber-700'
                                    : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border-slate-300 dark:border-border'
                                }`}
                              >
                                {editingTemplate.layout.footer.showRightText !== false ? '✓ Aktif' : '✕ Sembunyi'}
                              </button>
                            </div>

                            {editingTemplate.layout.footer.showRightText !== false && (
                              <div className="space-y-2.5">
                                <div className="space-y-1">
                                  <div className="flex justify-between items-center">
                                    <Label className="text-[10px] font-medium text-slate-700 dark:text-slate-200">Isi Teks Kalimat 2:</Label>
                                    <span className="text-[9px] text-amber-800 dark:text-amber-200 font-medium">Gunakan {'{academicYear}'} untuk tahun ajaran dinamis</span>
                                  </div>
                                  <Input
                                    value={editingTemplate.layout.footer.rightText !== undefined ? editingTemplate.layout.footer.rightText : 'TP {academicYear}'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTemplate(prev => ({
                                        ...prev,
                                        layout: {
                                          ...prev.layout,
                                          footer: { ...prev.layout.footer, rightText: val }
                                        }
                                      }));
                                    }}
                                    placeholder="TP {academicYear}"
                                    className="h-7 text-xs font-semibold"
                                  />
                                </div>

                                {/* Slider Geser Posisi Kalimat 2 */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-white dark:bg-card p-2 rounded border border-amber-100 dark:border-amber-800">
                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                                      <span>
                                        {editingTemplate.layout.footer.positionMode === 'free' 
                                          ? 'Posisi Horizontal X Kalimat 2' 
                                          : 'Geser Posisi dari Kanan'}
                                      </span>
                                      <span className="font-mono text-amber-700 dark:text-amber-300 font-bold">
                                        {editingTemplate.layout.footer.positionMode === 'free'
                                          ? (editingTemplate.layout.footer.rightTextX !== undefined ? editingTemplate.layout.footer.rightTextX : 220)
                                          : (editingTemplate.layout.footer.rightTextRight !== undefined ? editingTemplate.layout.footer.rightTextRight : 14)}px
                                      </span>
                                    </div>
                                    <input 
                                      type="range" 
                                      min="0" 
                                      max={editingTemplate.layout.footer.positionMode === 'free' ? 300 : 200}
                                      value={editingTemplate.layout.footer.positionMode === 'free'
                                        ? (editingTemplate.layout.footer.rightTextX !== undefined ? editingTemplate.layout.footer.rightTextX : 220)
                                        : (editingTemplate.layout.footer.rightTextRight !== undefined ? editingTemplate.layout.footer.rightTextRight : 14)}
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value);
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            footer: {
                                              ...prev.layout.footer,
                                              ...(prev.layout.footer.positionMode === 'free'
                                                ? { rightTextX: val }
                                                : { rightTextRight: val })
                                            }
                                          }
                                        }));
                                      }}
                                      className="w-full h-1.5 bg-amber-200 rounded-lg cursor-pointer accent-amber-700"
                                    />
                                    <span className="text-[8.5px] text-slate-600 dark:text-slate-300 block">Geser agar posisinya pas di dalam atau di luar bidang ornamen.</span>
                                  </div>

                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                                      <span>Geser Vertikal Y (Naik/Turun)</span>
                                      <span className="font-mono text-amber-700 dark:text-amber-300 font-bold">
                                        {editingTemplate.layout.footer.rightTextY || 0}px
                                      </span>
                                    </div>
                                    <input 
                                      type="range" 
                                      min="-15" 
                                      max="20" 
                                      value={editingTemplate.layout.footer.rightTextY || 0}
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value);
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            footer: { ...prev.layout.footer, rightTextY: val }
                                          }
                                        }));
                                      }}
                                      className="w-full h-1.5 bg-amber-200 rounded-lg cursor-pointer accent-amber-700"
                                    />
                                    <span className="text-[8.5px] text-slate-600 dark:text-slate-300 block">Naik (+) atau Turun (-) posisi vertikal teks.</span>
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {/* Font Size */}
                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                                      <span>Ukuran Font Teks 2</span>
                                      <span className="font-mono text-amber-700 dark:text-amber-300 font-bold">
                                        {(editingTemplate.layout.footer.rightFontSize || (editingTemplate.layout.footer.fontSize ? editingTemplate.layout.footer.fontSize + 0.3 : 5.5)).toFixed(1)}px
                                      </span>
                                    </div>
                                    <input 
                                      type="range" 
                                      min="3.5" 
                                      max="9.0" 
                                      step="0.2"
                                      value={editingTemplate.layout.footer.rightFontSize || (editingTemplate.layout.footer.fontSize ? editingTemplate.layout.footer.fontSize + 0.3 : 5.5)}
                                      onChange={(e) => {
                                        const val = parseFloat(e.target.value);
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            footer: { ...prev.layout.footer, rightFontSize: val }
                                          }
                                        }));
                                      }}
                                      className="w-full h-1.5 bg-amber-200 rounded-lg cursor-pointer accent-amber-700"
                                    />
                                  </div>

                                  {/* Color for Right Text */}
                                  <div className="space-y-1">
                                    <Label className="text-[9.5px] font-medium text-slate-600 dark:text-slate-300 block truncate">Warna Teks Kalimat 2</Label>
                                    <div className="flex items-center gap-1.5">
                                      <input 
                                        type="color" 
                                        value={editingTemplate.layout.footer.rightTextColor || editingTemplate.layout.footer.textColor || (editingTemplate.layout.footer.useBgColor ? '#ffffff' : editingTemplate.accentColor || '#d97706')}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setEditingTemplate(prev => ({
                                            ...prev,
                                            layout: {
                                              ...prev.layout,
                                              footer: { ...prev.layout.footer, rightTextColor: val }
                                            }
                                          }));
                                        }}
                                        className="w-6 h-6 rounded border cursor-pointer p-0"
                                      />
                                      <Input
                                        value={editingTemplate.layout.footer.rightTextColor || editingTemplate.layout.footer.textColor || (editingTemplate.layout.footer.useBgColor ? '#ffffff' : editingTemplate.accentColor || '#d97706')}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setEditingTemplate(prev => ({
                                            ...prev,
                                            layout: {
                                              ...prev.layout,
                                              footer: { ...prev.layout.footer, rightTextColor: val }
                                            }
                                          }));
                                        }}
                                        className="h-6 text-[10px] font-mono uppercase px-1 flex-1"
                                      />
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* PENGATURAN BENTUK BLOK FOOTER (9 PILIHAN BENTUK ELEGAN) */}
                          <div className="bg-slate-50 dark:bg-muted/50 p-3 rounded-lg border border-slate-200 dark:border-border space-y-3.5">
                            <div className="flex items-center justify-between border-b border-slate-200 dark:border-border pb-1.5">
                              <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                                <span>🎨</span> Desain & Bentuk Blok Footer (9 Pilihan Desain)
                              </span>
                              <span className="text-[9.5px] font-mono text-amber-800 dark:text-amber-200 font-bold">
                                Bentuk: {editingTemplate.layout.footer.blockShape || (editingTemplate.layout.footer.useBgColor ? 'full-solid' : 'none')}
                              </span>
                            </div>

                            {/* Grid 9 Pilihan Bentuk Blok Footer */}
                            <div className="grid grid-cols-3 gap-1.5">
                              {[
                                { id: 'none', label: 'Transparan', desc: 'Tanpa blok latar belakang', icon: '🚫' },
                                { id: 'full-solid', label: 'Solid Bar', desc: 'Pita persegi klasik bawah', icon: '⬛' },
                                { id: 'curved-wave-up', label: 'Gelombang', desc: 'Lekukan gelombang naik', icon: '🌊' },
                                { id: 'islamic-arch-up', label: 'Kubah Mihrab', desc: 'Kubah lengkung islami naik', icon: '🕌' },
                                { id: 'floating-capsule', label: 'Kapsul', desc: 'Pita melayang kapsul', icon: '💊' },
                                { id: 'diagonal-cut', label: 'Diagonal', desc: 'Potongan miring dinamis', icon: '📐' },
                                { id: 'gold-ribbon-bar', label: 'Pita Lis Emas', desc: 'Lis aksen emas ganda', icon: '🎗️' },
                                { id: 'andalusian-notch', label: 'Andalusia', desc: 'Lekukan maroko terbalik', icon: '🏛️' },
                                { id: 'dual-floating-badge', label: 'Dua Badge', desc: 'Dua kapsul terpisah', icon: '🏷️' }
                              ].map((shapeOpt) => {
                                const currentShape = editingTemplate.layout.footer.blockShape || (editingTemplate.layout.footer.useBgColor ? 'full-solid' : 'none');
                                const isSelected = currentShape === shapeOpt.id;

                                return (
                                  <button
                                    key={shapeOpt.id}
                                    type="button"
                                    onClick={() => setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        footer: {
                                          ...prev.layout.footer,
                                          blockShape: shapeOpt.id as any,
                                          useBgColor: shapeOpt.id !== 'none'
                                        }
                                      }
                                    }))}
                                    className={`p-2 rounded-lg border text-left transition-all relative ${
                                      isSelected
                                        ? 'bg-amber-600/10 border-amber-600 shadow-sm ring-1 ring-amber-600'
                                        : 'bg-white dark:bg-card border-slate-200 dark:border-border hover:border-amber-300 hover:bg-amber-50/50 dark:hover:bg-amber-950/40'
                                    }`}
                                  >
                                    <div className="flex items-center gap-1.5 mb-0.5">
                                      <span className="text-sm">{shapeOpt.icon}</span>
                                      <span className={`text-[10px] font-bold truncate ${isSelected ? 'text-amber-900 dark:text-amber-100' : 'text-slate-700 dark:text-slate-200'}`}>
                                        {shapeOpt.label}
                                      </span>
                                    </div>
                                    <p className="text-[8px] text-slate-600 dark:text-slate-300 line-clamp-1">{shapeOpt.desc}</p>
                                    {isSelected && (
                                      <span className="absolute top-1 right-1 w-2 h-2 rounded-full bg-amber-600"></span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>

                            {/* Pengaturan Warna Solid & Gradien Blok */}
                            {(editingTemplate.layout.footer.blockShape || (editingTemplate.layout.footer.useBgColor ? 'full-solid' : 'none')) !== 'none' && (
                              <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-border">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                  <div className="space-y-1">
                                    <Label className="text-[9.5px] font-medium text-slate-700 dark:text-slate-200 block">Warna Solid Kiri</Label>
                                    <div className="flex items-center gap-1">
                                      <input 
                                        type="color" 
                                        value={editingTemplate.layout.footer.bgColor || editingTemplate.accentColor || '#2d6a4f'}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setEditingTemplate(prev => ({
                                            ...prev,
                                            layout: {
                                              ...prev.layout,
                                              footer: {
                                                ...prev.layout.footer,
                                                bgColor: val
                                              }
                                            }
                                          }));
                                        }}
                                        className="w-6 h-6 rounded border cursor-pointer p-0"
                                      />
                                      <Input
                                        value={editingTemplate.layout.footer.bgColor || editingTemplate.accentColor || '#2d6a4f'}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setEditingTemplate(prev => ({
                                            ...prev,
                                            layout: {
                                              ...prev.layout,
                                              footer: { ...prev.layout.footer, bgColor: val }
                                            }
                                          }));
                                        }}
                                        className="h-6 text-[10px] font-mono uppercase px-1 w-20"
                                      />
                                    </div>
                                  </div>

                                  <div className="space-y-1">
                                    <Label className="text-[9.5px] font-medium text-slate-700 dark:text-slate-200 block">Warna Solid Kanan (Gradien)</Label>
                                    <div className="flex items-center gap-1">
                                      <input 
                                        type="color" 
                                        value={editingTemplate.layout.footer.bgColor2 || editingTemplate.layout.footer.bgColor || editingTemplate.accentColor || '#2d6a4f'}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setEditingTemplate(prev => ({
                                            ...prev,
                                            layout: {
                                              ...prev.layout,
                                              footer: {
                                                ...prev.layout.footer,
                                                bgColor2: val
                                              }
                                            }
                                          }));
                                        }}
                                        className="w-6 h-6 rounded border cursor-pointer p-0"
                                      />
                                      <Input
                                        value={editingTemplate.layout.footer.bgColor2 || editingTemplate.layout.footer.bgColor || editingTemplate.accentColor || '#2d6a4f'}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setEditingTemplate(prev => ({
                                            ...prev,
                                            layout: {
                                              ...prev.layout,
                                              footer: { ...prev.layout.footer, bgColor2: val }
                                            }
                                          }));
                                        }}
                                        className="h-6 text-[10px] font-mono uppercase px-1 w-20"
                                      />
                                    </div>
                                  </div>

                                  <div className="space-y-1">
                                    <Label className="text-[9.5px] font-medium text-slate-700 dark:text-slate-200 block">Warna Lis Atas (Emas/Aksen)</Label>
                                    <div className="flex items-center gap-1">
                                      <input 
                                        type="color" 
                                        value={editingTemplate.layout.footer.borderTopColor || editingTemplate.accentLightColor || '#fde047'}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setEditingTemplate(prev => ({
                                            ...prev,
                                            layout: {
                                              ...prev.layout,
                                              footer: {
                                                ...prev.layout.footer,
                                                borderTopColor: val
                                              }
                                            }
                                          }));
                                        }}
                                        className="w-6 h-6 rounded border cursor-pointer p-0"
                                      />
                                      <Input
                                        value={editingTemplate.layout.footer.borderTopColor || editingTemplate.accentLightColor || '#fde047'}
                                        onChange={(e) => {
                                          const val = e.target.value;
                                          setEditingTemplate(prev => ({
                                            ...prev,
                                            layout: {
                                              ...prev.layout,
                                              footer: { ...prev.layout.footer, borderTopColor: val }
                                            }
                                          }));
                                        }}
                                        className="h-6 text-[10px] font-mono uppercase px-1 w-20"
                                      />
                                    </div>
                                  </div>
                                </div>

                                {/* Sliders for height, offset, border, opacity */}
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-200 dark:border-border">
                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[9.5px] font-medium text-slate-700 dark:text-slate-200">
                                      <span>Tinggi Blok</span>
                                      <span className="font-mono text-amber-700 dark:text-amber-300 font-bold">
                                        {editingTemplate.layout.footer.h || 18}px
                                      </span>
                                    </div>
                                    <input 
                                      type="range" 
                                      min="14" 
                                      max="36" 
                                      value={editingTemplate.layout.footer.h || 18}
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value);
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            footer: { ...prev.layout.footer, h: val }
                                          }
                                        }));
                                      }}
                                      className="w-full h-1.5 bg-amber-200 rounded-lg cursor-pointer accent-amber-700"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[9.5px] font-medium text-slate-700 dark:text-slate-200">
                                      <span>Posisi Bawah</span>
                                      <span className="font-mono text-amber-700 dark:text-amber-300 font-bold">
                                        {editingTemplate.layout.footer.bottom || 0}px
                                      </span>
                                    </div>
                                    <input 
                                      type="range" 
                                      min="0" 
                                      max="25" 
                                      value={editingTemplate.layout.footer.bottom || 0}
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value);
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            footer: { ...prev.layout.footer, bottom: val }
                                          }
                                        }));
                                      }}
                                      className="w-full h-1.5 bg-amber-200 rounded-lg cursor-pointer accent-amber-700"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[9.5px] font-medium text-slate-700 dark:text-slate-200">
                                      <span>Ketebalan Lis</span>
                                      <span className="font-mono text-amber-700 dark:text-amber-300 font-bold">
                                        {editingTemplate.layout.footer.borderTopWidth !== undefined ? editingTemplate.layout.footer.borderTopWidth : 1.5}px
                                      </span>
                                    </div>
                                    <input 
                                      type="range" 
                                      min="0" 
                                      max="4" 
                                      step="0.5"
                                      value={editingTemplate.layout.footer.borderTopWidth !== undefined ? editingTemplate.layout.footer.borderTopWidth : 1.5}
                                      onChange={(e) => {
                                        const val = parseFloat(e.target.value);
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            footer: { ...prev.layout.footer, borderTopWidth: val }
                                          }
                                        }));
                                      }}
                                      className="w-full h-1.5 bg-amber-200 rounded-lg cursor-pointer accent-amber-700"
                                    />
                                  </div>

                                  <div className="space-y-1">
                                    <div className="flex justify-between text-[9.5px] font-medium text-slate-700 dark:text-slate-200">
                                      <span>Opasitas Blok</span>
                                      <span className="font-mono text-amber-700 dark:text-amber-300 font-bold">
                                        {Math.round((editingTemplate.layout.footer.blockOpacity !== undefined ? editingTemplate.layout.footer.blockOpacity : 1.0) * 100)}%
                                      </span>
                                    </div>
                                    <input 
                                      type="range" 
                                      min="0.2" 
                                      max="1.0" 
                                      step="0.05"
                                      value={editingTemplate.layout.footer.blockOpacity !== undefined ? editingTemplate.layout.footer.blockOpacity : 1.0}
                                      onChange={(e) => {
                                        const val = parseFloat(e.target.value);
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            footer: { ...prev.layout.footer, blockOpacity: val }
                                          }
                                        }));
                                      }}
                                      className="w-full h-1.5 bg-amber-200 rounded-lg cursor-pointer accent-amber-700"
                                    />
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SISI BELAKANG (TATA TERTIB & VERIFIKASI) CONTROLS */}
                {activeLayoutTab === 'back' && (
                  <div className="space-y-4 pt-1">
                    {/* Logo Belakang Controls */}
                    <div className="space-y-3 bg-white dark:bg-card p-3 rounded-xl border border-emerald-100 dark:border-emerald-800 shadow-sm">
                      <div className="flex items-center justify-between border-b border-emerald-100/80 dark:border-emerald-800 pb-1.5">
                        <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-100 uppercase tracking-wider block">
                          Logo Sisi Belakang
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingTemplate(prev => {
                              const curLogo = prev.layout.back?.logo || prev.layout.logo;
                              return {
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  back: {
                                    rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                    verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                    header: prev.layout.back?.header || prev.layout.header,
                                    ...prev.layout.back,
                                    logo: {
                                      ...curLogo,
                                      show: curLogo.show !== false ? false : true
                                    }
                                  }
                                }
                              };
                            })}
                            className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                              (editingTemplate.layout.back?.logo?.show ?? editingTemplate.layout.logo.show) !== false
                                ? 'bg-emerald-700 text-white'
                                : 'bg-slate-200 dark:bg-muted text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {(editingTemplate.layout.back?.logo?.show ?? editingTemplate.layout.logo.show) !== false ? 'Ditampilkan' : 'Disembunyikan'}
                          </button>
                        </div>
                      </div>

                      {(editingTemplate.layout.back?.logo?.show ?? editingTemplate.layout.logo.show) !== false && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                                <span>Posisi Logo Belakang X</span>
                                <span className="font-mono text-emerald-700 dark:text-emerald-300">
                                  {(editingTemplate.layout.back?.logo?.x ?? editingTemplate.layout.logo.x)}px
                                </span>
                              </div>
                              <input 
                                type="range" 
                                min="2" 
                                max="150" 
                                value={(editingTemplate.layout.back?.logo?.x ?? editingTemplate.layout.logo.x)}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value);
                                  setEditingTemplate(prev => {
                                    const curLogo = prev.layout.back?.logo || prev.layout.logo;
                                    return {
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        back: {
                                          rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                          verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                          header: prev.layout.back?.header || prev.layout.header,
                                          ...prev.layout.back,
                                          logo: { ...curLogo, x: val }
                                        }
                                      }
                                    };
                                  });
                                }}
                                className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                              />
                            </div>
                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                                <span>Posisi Logo Belakang Y</span>
                                <span className="font-mono text-emerald-700 dark:text-emerald-300">
                                  {(editingTemplate.layout.back?.logo?.y ?? editingTemplate.layout.logo.y)}px
                                </span>
                              </div>
                              <input 
                                type="range" 
                                min="2" 
                                max="100" 
                                value={(editingTemplate.layout.back?.logo?.y ?? editingTemplate.layout.logo.y)}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value);
                                  setEditingTemplate(prev => {
                                    const curLogo = prev.layout.back?.logo || prev.layout.logo;
                                    return {
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        back: {
                                          rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                          verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                          header: prev.layout.back?.header || prev.layout.header,
                                          ...prev.layout.back,
                                          logo: { ...curLogo, y: val }
                                        }
                                      }
                                    };
                                  });
                                }}
                                className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                              />
                            </div>
                          </div>

                          <div className="space-y-1 pt-1">
                            <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                              <span>Ukuran Logo Belakang</span>
                              <span className="font-mono text-emerald-700 dark:text-emerald-300">
                                {(editingTemplate.layout.back?.logo?.w ?? editingTemplate.layout.logo.w ?? 38)}px
                              </span>
                            </div>
                            <input 
                              type="range" 
                              min="20" 
                              max="60" 
                              value={(editingTemplate.layout.back?.logo?.w ?? editingTemplate.layout.logo.w ?? 38)}
                              onChange={(e) => {
                                const val = parseInt(e.target.value);
                                setEditingTemplate(prev => {
                                  const curLogo = prev.layout.back?.logo || prev.layout.logo;
                                  return {
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      back: {
                                        rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                        verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                        header: prev.layout.back?.header || prev.layout.header,
                                        ...prev.layout.back,
                                        logo: { ...curLogo, w: val, h: val }
                                      }
                                    }
                                  };
                                });
                              }}
                              className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* 1. Header Belakang */}
                    <div className="space-y-3 bg-emerald-50/40 dark:bg-emerald-950/30 p-3 rounded-xl border border-emerald-100 dark:border-emerald-800">
                      <div className="flex items-center justify-between border-b border-emerald-100/80 dark:border-emerald-800 pb-1.5">
                        <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-100 uppercase tracking-wider block">
                          1. Header &amp; Judul Tata Tertib
                        </span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setEditingTemplate(prev => ({
                              ...prev,
                              layout: {
                                ...prev.layout,
                                back: {
                                  rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                  verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                  header: {
                                    ...(prev.layout.back?.header || prev.layout.header),
                                    textAlign: 'left'
                                  }
                                }
                              }
                            }))}
                            className={`px-2 py-0.5 text-[10px] font-semibold rounded ${
                              (editingTemplate.layout.back?.header?.textAlign || editingTemplate.layout.header.textAlign || 'left') === 'left'
                                ? 'bg-emerald-700 text-white'
                                : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border'
                            }`}
                          >
                            Rata Kiri
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingTemplate(prev => ({
                              ...prev,
                              layout: {
                                ...prev.layout,
                                back: {
                                  rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                  verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                  header: {
                                    ...(prev.layout.back?.header || prev.layout.header),
                                    textAlign: 'center'
                                  }
                                }
                              }
                            }))}
                            className={`px-2 py-0.5 text-[10px] font-semibold rounded ${
                              (editingTemplate.layout.back?.header?.textAlign || editingTemplate.layout.header.textAlign) === 'center'
                                ? 'bg-emerald-700 text-white'
                                : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border'
                            }`}
                          >
                            Rata Tengah
                          </button>
                        </div>
                      </div>

                      {/* Header Posisi X & Y */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Posisi Header Belakang X</span>
                            <span className="font-mono text-emerald-700 dark:text-emerald-300">
                              {editingTemplate.layout.back?.header?.x ?? editingTemplate.layout.header.x}px
                            </span>
                          </div>
                          <input 
                            type="range" 
                            min="5" 
                            max="180" 
                            value={editingTemplate.layout.back?.header?.x ?? editingTemplate.layout.header.x}
                            onChange={(e) => {
                              const val = parseInt(e.target.value);
                              setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  back: {
                                    rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                    verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                    header: {
                                      ...(prev.layout.back?.header || prev.layout.header),
                                      x: val
                                    }
                                  }
                                }
                              }));
                            }}
                            className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Posisi Header Belakang Y</span>
                            <span className="font-mono text-emerald-700 dark:text-emerald-300">
                              {editingTemplate.layout.back?.header?.y ?? editingTemplate.layout.header.y}px
                            </span>
                          </div>
                          <input 
                            type="range" 
                            min="2" 
                            max="80" 
                            value={editingTemplate.layout.back?.header?.y ?? editingTemplate.layout.header.y}
                            onChange={(e) => {
                              const val = parseInt(e.target.value);
                              setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  back: {
                                    rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                    verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                    header: {
                                      ...(prev.layout.back?.header || prev.layout.header),
                                      y: val
                                    }
                                  }
                                }
                              }));
                            }}
                            className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                          />
                        </div>
                      </div>

                      {/* Font Family & Spacing */}
                      <div className="grid grid-cols-2 gap-3 pt-1 border-t border-emerald-100/60 dark:border-emerald-800">
                        <div className="space-y-1">
                          <Label className="text-[10.5px] font-bold text-slate-700 dark:text-slate-200 block">Jenis Font Judul</Label>
                          <select
                            value={editingTemplate.layout.back?.header?.fontFamily || 'Cinzel'}
                            onChange={(e) => {
                              const val = e.target.value;
                              setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  back: {
                                    rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                    verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                    header: {
                                      ...(prev.layout.back?.header || prev.layout.header),
                                      fontFamily: val
                                    }
                                  }
                                }
                              }));
                            }}
                            className="w-full text-xs h-8 px-2 bg-white dark:bg-card border border-slate-200 dark:border-border rounded-md text-slate-800 dark:text-slate-100 font-medium focus:ring-1 focus:ring-emerald-500"
                          >
                            <option value="Cinzel">Cinzel (Klasik / Serif Elegan)</option>
                            <option value="Inter">Inter (Modern Clean Sans)</option>
                            <option value="Playfair Display">Playfair Display (Serif Mewah)</option>
                            <option value="Montserrat">Montserrat (Geometric Sans)</option>
                            <option value="Plus Jakarta Sans">Plus Jakarta Sans (Formal Modern)</option>
                            <option value="Merriweather">Merriweather (Editorial Serif)</option>
                            <option value="Amiri">Amiri (Nuansa Arabesque)</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Jarak Antar Baris Header</span>
                            <span className="font-mono text-emerald-700 dark:text-emerald-300">
                              {(editingTemplate.layout.back?.header?.lineSpacing !== undefined ? editingTemplate.layout.back?.header?.lineSpacing : 1.5).toFixed(1)}px
                            </span>
                          </div>
                          <input 
                            type="range" 
                            min="0" 
                            max="6" 
                            step="0.5"
                            value={editingTemplate.layout.back?.header?.lineSpacing !== undefined ? editingTemplate.layout.back?.header?.lineSpacing : 1.5}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  back: {
                                    rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                    verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                    header: {
                                      ...(prev.layout.back?.header || prev.layout.header),
                                      lineSpacing: val
                                    }
                                  }
                                }
                              }));
                            }}
                            className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                          />
                        </div>
                      </div>

                      {/* Font Sizes (Judul & Subtitle) */}
                      <div className="grid grid-cols-2 gap-3 pt-1 border-t border-emerald-100/60 dark:border-emerald-800">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Uk. Judul Belakang</span>
                            <span className="font-mono text-emerald-700 dark:text-emerald-300">
                              {(editingTemplate.layout.back?.header?.institutionFontSize || 8.5).toFixed(1)}px
                            </span>
                          </div>
                          <input 
                            type="range" 
                            min="6" 
                            max="12" 
                            step="0.2"
                            value={editingTemplate.layout.back?.header?.institutionFontSize || 8.5}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  back: {
                                    rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                    verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                    header: {
                                      ...(prev.layout.back?.header || prev.layout.header),
                                      institutionFontSize: val
                                    }
                                  }
                                }
                              }));
                            }}
                            className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Uk. Subtitle Belakang</span>
                            <span className="font-mono text-emerald-700 dark:text-emerald-300">
                              {(editingTemplate.layout.back?.header?.subtitleFontSize || 5.2).toFixed(1)}px
                            </span>
                          </div>
                          <input 
                            type="range" 
                            min="4" 
                            max="7.5" 
                            step="0.2"
                            value={editingTemplate.layout.back?.header?.subtitleFontSize || 5.2}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  back: {
                                    rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                    verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                    header: {
                                      ...(prev.layout.back?.header || prev.layout.header),
                                      subtitleFontSize: val
                                    }
                                  }
                                }
                              }));
                            }}
                            className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                          />
                        </div>
                      </div>

                      {/* Header Belakang Custom Colors */}
                      <div className="grid grid-cols-2 gap-3 pt-1 border-t border-emerald-100/60 dark:border-emerald-800">
                        <div className="space-y-1">
                          <Label className="text-[9.5px] font-medium text-slate-600 dark:text-slate-300 block">Warna Judul</Label>
                          <div className="flex items-center gap-1.5">
                            <input 
                              type="color" 
                              value={editingTemplate.layout.back?.header?.colorInstitution || editingTemplate.primaryTextColor || '#1b4332'}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    back: {
                                      rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                      verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                      header: {
                                        ...(prev.layout.back?.header || prev.layout.header),
                                        colorInstitution: val
                                      }
                                    }
                                  }
                                }));
                              }}
                              className="w-6 h-6 rounded border cursor-pointer p-0"
                            />
                            <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 truncate">
                              {editingTemplate.layout.back?.header?.colorInstitution || editingTemplate.primaryTextColor}
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[9.5px] font-medium text-slate-600 dark:text-slate-300 block">Warna Subtitle</Label>
                          <div className="flex items-center gap-1.5">
                            <input 
                              type="color" 
                              value={editingTemplate.layout.back?.header?.colorSubtitle || editingTemplate.secondaryTextColor || '#40916c'}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    back: {
                                      rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                      verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                      header: {
                                        ...(prev.layout.back?.header || prev.layout.header),
                                        colorSubtitle: val
                                      }
                                    }
                                  }
                                }));
                              }}
                              className="w-6 h-6 rounded border cursor-pointer p-0"
                            />
                            <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 truncate">
                              {editingTemplate.layout.back?.header?.colorSubtitle || editingTemplate.secondaryTextColor}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Outline / Stroke Header Belakang */}
                      <div className="pt-2 border-t border-emerald-100/80 dark:border-emerald-800 space-y-2">
                        <div className="flex items-center justify-between">
                          <Label className="text-[10px] font-bold text-emerald-900 dark:text-emerald-100 flex items-center gap-1.5">
                            <Sparkles className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                            Garis Tepi / Line Teks Judul Belakang (Outline Kontras)
                          </Label>
                          <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-300 font-bold">
                            {(editingTemplate.layout.back?.header?.strokeWidth || 0).toFixed(1)}px
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 items-center">
                          <div className="col-span-2 space-y-1">
                            <input 
                              type="range" 
                              min="0" 
                              max="2.5" 
                              step="0.2"
                              value={editingTemplate.layout.back?.header?.strokeWidth || 0}
                              onChange={(e) => {
                                const val = parseFloat(e.target.value);
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    back: {
                                      rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                      verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                      header: {
                                        ...(prev.layout.back?.header || prev.layout.header),
                                        strokeWidth: val
                                      }
                                    }
                                  }
                                }));
                              }}
                              className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                            />
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    back: {
                                      rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                      verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                      header: {
                                        ...(prev.layout.back?.header || prev.layout.header),
                                        strokeWidth: 0
                                      }
                                    }
                                  }
                                }))}
                                className={`px-1.5 py-0.5 text-[8.5px] font-bold rounded border ${
                                  !editingTemplate.layout.back?.header?.strokeWidth
                                    ? 'bg-emerald-700 text-white'
                                    : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                Tanpa (0)
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    back: {
                                      rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                      verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                      header: {
                                        ...(prev.layout.back?.header || prev.layout.header),
                                        strokeWidth: 0.8,
                                        strokeColor: prev.layout.back?.header?.strokeColor || '#ffffff'
                                      }
                                    }
                                  }
                                }))}
                                className={`px-1.5 py-0.5 text-[8.5px] font-bold rounded border ${
                                  editingTemplate.layout.back?.header?.strokeWidth === 0.8
                                    ? 'bg-emerald-700 text-white'
                                    : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                Tipis (0.8px)
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    back: {
                                      rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                      verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                      header: {
                                        ...(prev.layout.back?.header || prev.layout.header),
                                        strokeWidth: 1.4,
                                        strokeColor: prev.layout.back?.header?.strokeColor || '#ffffff'
                                      }
                                    }
                                  }
                                }))}
                                className={`px-1.5 py-0.5 text-[8.5px] font-bold rounded border ${
                                  editingTemplate.layout.back?.header?.strokeWidth === 1.4
                                    ? 'bg-emerald-700 text-white'
                                    : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                Tebal (1.4px)
                              </button>
                            </div>
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[9px] font-medium text-slate-600 dark:text-slate-300 block truncate">Warna Line</Label>
                            <div className="flex items-center gap-1">
                              <input 
                                type="color" 
                                value={editingTemplate.layout.back?.header?.strokeColor || '#ffffff'}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      back: {
                                        rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                        verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                        header: {
                                          ...(prev.layout.back?.header || prev.layout.header),
                                          strokeColor: val
                                        }
                                      }
                                    }
                                  }));
                                }}
                                className="w-6 h-6 rounded border cursor-pointer p-0"
                              />
                              <span className="text-[9px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                {editingTemplate.layout.back?.header?.strokeColor || '#ffffff'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 2. Daftar Tata Tertib & Spacing */}
                    <div className="space-y-3 bg-emerald-50/50 dark:bg-emerald-950/30 p-3 rounded-xl border border-emerald-100 dark:border-emerald-800">
                      <div className="border-b border-emerald-100/80 dark:border-emerald-800 pb-1.5">
                        <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-100 uppercase tracking-wider block">
                          2. Posisi, Jarak &amp; Huruf Daftar Tata Tertib
                        </span>
                      </div>

                      {/* Position X & Y */}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Tata Tertib X (Kiri)</span>
                            <span className="font-mono text-emerald-700 dark:text-emerald-300">
                              {editingTemplate.layout.back?.rules?.x ?? 16}px
                            </span>
                          </div>
                          <input 
                            type="range" 
                            min="5" 
                            max="160" 
                            value={editingTemplate.layout.back?.rules?.x ?? 16}
                            onChange={(e) => {
                              const val = parseInt(e.target.value);
                              setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  back: {
                                    header: prev.layout.back?.header || prev.layout.header,
                                    verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                    rules: {
                                      ...(prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 }),
                                      x: val
                                    }
                                  }
                                }
                              }));
                            }}
                            className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Tata Tertib Y (Atas)</span>
                            <span className="font-mono text-emerald-700 dark:text-emerald-300">
                              {editingTemplate.layout.back?.rules?.y ?? 46}px
                            </span>
                          </div>
                          <input 
                            type="range" 
                            min="20" 
                            max="120" 
                            value={editingTemplate.layout.back?.rules?.y ?? 46}
                            onChange={(e) => {
                              const val = parseInt(e.target.value);
                              setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  back: {
                                    header: prev.layout.back?.header || prev.layout.header,
                                    verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                    rules: {
                                      ...(prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 }),
                                      y: val
                                    }
                                  }
                                }
                              }));
                            }}
                            className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                          />
                        </div>
                      </div>

                      {/* Font Size & Line Spacing */}
                      <div className="grid grid-cols-2 gap-3 pt-1 border-t border-emerald-100/60 dark:border-emerald-800">
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Ukuran Huruf Tata Tertib</span>
                            <span className="font-mono text-emerald-700 dark:text-emerald-300">
                              {(editingTemplate.layout.back?.rules?.fontSize ?? 5.6).toFixed(1)}px
                            </span>
                          </div>
                          <input 
                            type="range" 
                            min="4.0" 
                            max="8.0" 
                            step="0.2"
                            value={editingTemplate.layout.back?.rules?.fontSize ?? 5.6}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  back: {
                                    header: prev.layout.back?.header || prev.layout.header,
                                    verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                    rules: {
                                      ...(prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 }),
                                      fontSize: val
                                    }
                                  }
                                }
                              }));
                            }}
                            className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                          />
                        </div>
                        <div className="space-y-1">
                          <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                            <span>Jarak Antar Butir (Spacing)</span>
                            <span className="font-mono text-emerald-700 dark:text-emerald-300">
                              {(editingTemplate.layout.back?.rules?.lineSpacing !== undefined ? editingTemplate.layout.back?.rules?.lineSpacing : 3.5).toFixed(1)}px
                            </span>
                          </div>
                          <input 
                            type="range" 
                            min="1.5" 
                            max="8.0" 
                            step="0.5"
                            value={editingTemplate.layout.back?.rules?.lineSpacing !== undefined ? editingTemplate.layout.back?.rules?.lineSpacing : 3.5}
                            onChange={(e) => {
                              const val = parseFloat(e.target.value);
                              setEditingTemplate(prev => ({
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  back: {
                                    header: prev.layout.back?.header || prev.layout.header,
                                    verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                    rules: {
                                      ...(prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 }),
                                      lineSpacing: val
                                    }
                                  }
                                }
                              }));
                            }}
                            className="w-full h-1.5 bg-emerald-200 rounded-lg cursor-pointer accent-emerald-700"
                          />
                        </div>
                      </div>

                      {/* Custom Colors Rules */}
                      <div className="grid grid-cols-2 gap-3 pt-1 border-t border-emerald-100/60 dark:border-emerald-800">
                        <div className="space-y-1">
                          <Label className="text-[10px] font-medium text-slate-600 dark:text-slate-300 block">Warna Teks Aturan</Label>
                          <div className="flex items-center gap-1.5">
                            <input 
                              type="color" 
                              value={editingTemplate.layout.back?.rules?.textColor || '#1e293b'}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    back: {
                                      header: prev.layout.back?.header || prev.layout.header,
                                      verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                      rules: {
                                        ...(prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 }),
                                        textColor: val
                                      }
                                    }
                                  }
                                }));
                              }}
                              className="w-6 h-6 rounded border cursor-pointer p-0"
                            />
                            <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300">
                              {editingTemplate.layout.back?.rules?.textColor || '#1e293b'}
                            </span>
                          </div>
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-medium text-slate-600 dark:text-slate-300 block">Warna Icon Bullet</Label>
                          <div className="flex items-center gap-1.5">
                            <input 
                              type="color" 
                              value={editingTemplate.layout.back?.rules?.iconColor || editingTemplate.accentColor || '#2d6a4f'}
                              onChange={(e) => {
                                const val = e.target.value;
                                setEditingTemplate(prev => ({
                                  ...prev,
                                  layout: {
                                    ...prev.layout,
                                    back: {
                                      header: prev.layout.back?.header || prev.layout.header,
                                      verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                      rules: {
                                        ...(prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 }),
                                        iconColor: val
                                      }
                                    }
                                  }
                                }));
                              }}
                              className="w-6 h-6 rounded border cursor-pointer p-0"
                            />
                            <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300">
                              {editingTemplate.layout.back?.rules?.iconColor || editingTemplate.accentColor}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* 3. Verification Badge Position & Toggle */}
                    <div className="space-y-2 bg-slate-50 dark:bg-muted/50 p-3 rounded-xl border border-slate-200 dark:border-border">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider block">
                          3. Kotak Verifikasi HP / Scan
                        </span>
                        <Button 
                          type="button" 
                          size="sm"
                          variant={(editingTemplate.layout.back?.verifyBadge?.show !== false) ? 'default' : 'outline'}
                          onClick={() => {
                            const currentShow = editingTemplate.layout.back?.verifyBadge?.show !== false;
                            setEditingTemplate(prev => ({
                              ...prev,
                              layout: {
                                ...prev.layout,
                                back: {
                                  header: prev.layout.back?.header || prev.layout.header,
                                  rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                  verifyBadge: {
                                    ...(prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72 }),
                                    show: !currentShow
                                  }
                                }
                              }
                            }));
                          }}
                          className="h-6 text-[10px] px-2"
                        >
                          {(editingTemplate.layout.back?.verifyBadge?.show !== false) ? 'Ditampilkan' : 'Disembunyikan'}
                        </Button>
                      </div>

                      {(editingTemplate.layout.back?.verifyBadge?.show !== false) && (
                        <div className="space-y-2 pt-1 border-t border-slate-200/60 dark:border-border">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                                <span>Posisi X Kotak</span>
                                <span className="font-mono text-blue-700 dark:text-blue-400">
                                  {editingTemplate.layout.back?.verifyBadge?.x ?? 236}px
                                </span>
                              </div>
                              <input 
                                type="range" 
                                min="120" 
                                max="255" 
                                value={editingTemplate.layout.back?.verifyBadge?.x ?? 236}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value);
                                  setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      back: {
                                        header: prev.layout.back?.header || prev.layout.header,
                                        rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                        verifyBadge: {
                                          ...(prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true }),
                                          x: val
                                        }
                                      }
                                    }
                                  }));
                                }}
                                className="w-full h-1.5 bg-slate-200 dark:bg-muted rounded-lg cursor-pointer accent-blue-600"
                              />
                            </div>
                            <div className="space-y-1">
                              <div className="flex justify-between text-[11px] font-medium text-slate-700 dark:text-slate-200">
                                <span>Posisi Y Kotak</span>
                                <span className="font-mono text-blue-700 dark:text-blue-400">
                                  {editingTemplate.layout.back?.verifyBadge?.y ?? 44}px
                                </span>
                              </div>
                              <input 
                                type="range" 
                                min="15" 
                                max="110" 
                                value={editingTemplate.layout.back?.verifyBadge?.y ?? 44}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value);
                                  setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      back: {
                                        header: prev.layout.back?.header || prev.layout.header,
                                        rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                        verifyBadge: {
                                          ...(prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true }),
                                          y: val
                                        }
                                      }
                                    }
                                  }));
                                }}
                                className="w-full h-1.5 bg-slate-200 dark:bg-muted rounded-lg cursor-pointer accent-blue-600"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3 pt-1">
                            <div className="space-y-1">
                              <Label className="text-[10px] font-medium text-slate-600 dark:text-slate-300 block">Warna Kotak (BG)</Label>
                              <div className="flex items-center gap-1.5">
                                <input 
                                  type="color" 
                                  value={editingTemplate.layout.back?.verifyBadge?.bgColor || editingTemplate.primaryTextColor || '#1b4332'}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        back: {
                                          header: prev.layout.back?.header || prev.layout.header,
                                          rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                          verifyBadge: {
                                            ...(prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true }),
                                            bgColor: val
                                          }
                                        }
                                      }
                                    }));
                                  }}
                                  className="w-6 h-6 rounded border cursor-pointer p-0"
                                />
                                <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                  {editingTemplate.layout.back?.verifyBadge?.bgColor || editingTemplate.primaryTextColor}
                                </span>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-[10px] font-medium text-slate-600 dark:text-slate-300 block">Warna Garis Tepi (Border)</Label>
                              <div className="flex items-center gap-1.5">
                                <input 
                                  type="color" 
                                  value={editingTemplate.layout.back?.verifyBadge?.borderColor || editingTemplate.accentColor || '#52b788'}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        back: {
                                          header: prev.layout.back?.header || prev.layout.header,
                                          rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                          verifyBadge: {
                                            ...(prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true }),
                                            borderColor: val
                                          }
                                        }
                                      }
                                    }));
                                  }}
                                  className="w-6 h-6 rounded border cursor-pointer p-0"
                                />
                                <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                  {editingTemplate.layout.back?.verifyBadge?.borderColor || editingTemplate.accentColor}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Footer Sisi Belakang Controls (Dinamis Per Kata) */}
                    <div className="space-y-3 bg-white dark:bg-card p-3 rounded-xl border border-emerald-100 dark:border-emerald-800 shadow-sm">
                      <div className="flex items-center justify-between border-b border-emerald-100/80 dark:border-emerald-800 pb-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-bold text-emerald-900 dark:text-emerald-100 uppercase tracking-wider block">
                            Footer Sisi Belakang
                          </span>
                          <span className="px-1.5 py-0.5 text-[8.5px] font-bold bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 rounded-full">
                            Warna Dinamis Per Kata
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditingTemplate(prev => {
                              const curBackFooter = prev.layout.back?.footer || {};
                              const isShowing = curBackFooter.show !== false;
                              return {
                                ...prev,
                                layout: {
                                  ...prev.layout,
                                  back: {
                                    rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                    verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                    header: prev.layout.back?.header || prev.layout.header,
                                    ...prev.layout.back,
                                    footer: {
                                      ...curBackFooter,
                                      show: !isShowing
                                    }
                                  }
                                }
                              };
                            })}
                            className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                              (editingTemplate.layout.back?.footer?.show ?? true) !== false
                                ? 'bg-emerald-700 text-white'
                                : 'bg-slate-200 dark:bg-muted text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {(editingTemplate.layout.back?.footer?.show ?? true) !== false ? 'Ditampilkan' : 'Disembunyikan'}
                          </button>
                        </div>
                      </div>

                      {(editingTemplate.layout.back?.footer?.show ?? true) !== false && (
                        <div className="space-y-3">
                          {/* Background and Position */}
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <Label className="text-[10px] font-medium text-slate-600 dark:text-slate-300 block">Mode Latar</Label>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      back: {
                                        rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                        verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                        header: prev.layout.back?.header || prev.layout.header,
                                        ...prev.layout.back,
                                        footer: {
                                          ...(prev.layout.back?.footer || {}),
                                          useBgColor: false
                                        }
                                      }
                                    }
                                  }))}
                                  className={`px-2 py-1 text-[9px] font-bold rounded flex-1 border ${
                                    !editingTemplate.layout.back?.footer?.useBgColor
                                      ? 'bg-emerald-700 text-white border-emerald-700'
                                      : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border-slate-200 dark:border-border'
                                  }`}
                                >
                                  Transparan
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      back: {
                                        rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                        verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                        header: prev.layout.back?.header || prev.layout.header,
                                        ...prev.layout.back,
                                        footer: {
                                          ...(prev.layout.back?.footer || {}),
                                          useBgColor: true,
                                          bgColor: prev.layout.back?.footer?.bgColor || prev.accentColor || '#2d6a4f'
                                        }
                                      }
                                    }
                                  }))}
                                  className={`px-2 py-1 text-[9px] font-bold rounded flex-1 border ${
                                    editingTemplate.layout.back?.footer?.useBgColor
                                      ? 'bg-emerald-700 text-white border-emerald-700'
                                      : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border-slate-200 dark:border-border'
                                  }`}
                                >
                                  Warna Solid
                                </button>
                              </div>
                            </div>

                            {editingTemplate.layout.back?.footer?.useBgColor && (
                              <div className="space-y-1">
                                <Label className="text-[10px] font-medium text-slate-600 dark:text-slate-300 block">Warna Latar Solid</Label>
                                <div className="flex items-center gap-1.5">
                                  <input 
                                    type="color" 
                                    value={editingTemplate.layout.back?.footer?.bgColor || editingTemplate.accentColor || '#2d6a4f'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTemplate(prev => ({
                                        ...prev,
                                        layout: {
                                          ...prev.layout,
                                          back: {
                                            rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                            verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                            header: prev.layout.back?.header || prev.layout.header,
                                            ...prev.layout.back,
                                            footer: {
                                              ...(prev.layout.back?.footer || {}),
                                              bgColor: val
                                            }
                                          }
                                        }
                                      }));
                                    }}
                                    className="w-6 h-6 rounded border cursor-pointer p-0"
                                  />
                                  <span className="text-[10px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                    {editingTemplate.layout.back?.footer?.bgColor || editingTemplate.accentColor}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                                <span>Posisi Bawah (Bottom)</span>
                                <span className="font-mono text-emerald-700 dark:text-emerald-300">
                                  {editingTemplate.layout.back?.footer?.bottom ?? 0}px
                                </span>
                              </div>
                              <input 
                                type="range" 
                                min="0" 
                                max="16" 
                                step="1"
                                value={editingTemplate.layout.back?.footer?.bottom ?? 0}
                                onChange={(e) => {
                                  const val = parseInt(e.target.value);
                                  setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      back: {
                                        rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                        verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                        header: prev.layout.back?.header || prev.layout.header,
                                        ...prev.layout.back,
                                        footer: {
                                          ...(prev.layout.back?.footer || {}),
                                          bottom: val
                                        }
                                      }
                                    }
                                  }));
                                }}
                                className="w-full h-1.5 bg-slate-200 dark:bg-muted rounded-lg cursor-pointer accent-emerald-600"
                              />
                            </div>

                            <div className="space-y-1">
                              <div className="flex justify-between text-[10px] font-medium text-slate-700 dark:text-slate-200">
                                <span>Ukuran Font</span>
                                <span className="font-mono text-emerald-700 dark:text-emerald-300">
                                  {(editingTemplate.layout.back?.footer?.fontSize ?? 5.2).toFixed(1)}px
                                </span>
                              </div>
                              <input 
                                type="range" 
                                min="3.5" 
                                max="7.5" 
                                step="0.2"
                                value={editingTemplate.layout.back?.footer?.fontSize ?? 5.2}
                                onChange={(e) => {
                                  const val = parseFloat(e.target.value);
                                  setEditingTemplate(prev => ({
                                    ...prev,
                                    layout: {
                                      ...prev.layout,
                                      back: {
                                        rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                        verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                        header: prev.layout.back?.header || prev.layout.header,
                                        ...prev.layout.back,
                                        footer: {
                                          ...(prev.layout.back?.footer || {}),
                                          fontSize: val
                                        }
                                      }
                                    }
                                  }));
                                }}
                                className="w-full h-1.5 bg-slate-200 dark:bg-muted rounded-lg cursor-pointer accent-emerald-600"
                              />
                            </div>
                          </div>

                          {/* Text Stroke / Outline Effect */}
                          <div className="p-2.5 bg-amber-50/70 dark:bg-amber-950/30 rounded-lg border border-amber-200/80 dark:border-amber-800 space-y-2">
                            <div className="flex items-center justify-between">
                              <Label className="text-[10px] font-bold text-amber-900 dark:text-amber-100 flex items-center gap-1.5">
                                <Sparkles className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                                Garis Tepi Teks Footer Belakang (Agar Kontras)
                              </Label>
                              <span className="font-mono text-[10px] text-amber-700 dark:text-amber-300 font-bold">
                                {(editingTemplate.layout.back?.footer?.strokeWidth ?? 0).toFixed(1)}px
                              </span>
                            </div>
                            <div className="grid grid-cols-3 gap-2 items-center">
                              <div className="col-span-2 space-y-1">
                                <input 
                                  type="range" 
                                  min="0" 
                                  max="2.0" 
                                  step="0.2"
                                  value={editingTemplate.layout.back?.footer?.strokeWidth ?? 0}
                                  onChange={(e) => {
                                    const val = parseFloat(e.target.value);
                                    setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        back: {
                                          rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                          verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                          header: prev.layout.back?.header || prev.layout.header,
                                          ...prev.layout.back,
                                          footer: {
                                            ...(prev.layout.back?.footer || {}),
                                            strokeWidth: val
                                          }
                                        }
                                      }
                                    }));
                                  }}
                                  className="w-full h-1.5 bg-amber-200 rounded-lg cursor-pointer accent-amber-700"
                                />
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        back: {
                                          rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                          verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                          header: prev.layout.back?.header || prev.layout.header,
                                          ...prev.layout.back,
                                          footer: { ...(prev.layout.back?.footer || {}), strokeWidth: 0 }
                                        }
                                      }
                                    }))}
                                    className={`px-1.5 py-0.5 text-[8.5px] font-bold rounded border ${
                                      !editingTemplate.layout.back?.footer?.strokeWidth
                                        ? 'bg-amber-700 text-white'
                                        : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    Tanpa (0)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        back: {
                                          rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                          verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                          header: prev.layout.back?.header || prev.layout.header,
                                          ...prev.layout.back,
                                          footer: { 
                                            ...(prev.layout.back?.footer || {}), 
                                            strokeWidth: 0.8,
                                            strokeColor: prev.layout.back?.footer?.strokeColor || '#000000'
                                          }
                                        }
                                      }
                                    }))}
                                    className={`px-1.5 py-0.5 text-[8.5px] font-bold rounded border ${
                                      editingTemplate.layout.back?.footer?.strokeWidth === 0.8
                                        ? 'bg-amber-700 text-white'
                                        : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    Tipis (0.8px)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingTemplate(prev => ({
                                      ...prev,
                                      layout: {
                                        ...prev.layout,
                                        back: {
                                          rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                          verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                          header: prev.layout.back?.header || prev.layout.header,
                                          ...prev.layout.back,
                                          footer: { 
                                            ...(prev.layout.back?.footer || {}), 
                                            strokeWidth: 1.4,
                                            strokeColor: prev.layout.back?.footer?.strokeColor || '#000000'
                                          }
                                        }
                                      }
                                    }))}
                                    className={`px-1.5 py-0.5 text-[8.5px] font-bold rounded border ${
                                      editingTemplate.layout.back?.footer?.strokeWidth === 1.4
                                        ? 'bg-amber-700 text-white'
                                        : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    Tebal (1.4px)
                                  </button>
                                </div>
                              </div>
                              <div className="space-y-1">
                                <Label className="text-[9px] font-medium text-slate-600 dark:text-slate-300 block truncate">Warna Line</Label>
                                <div className="flex items-center gap-1">
                                  <input 
                                    type="color" 
                                    value={editingTemplate.layout.back?.footer?.strokeColor || '#000000'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTemplate(prev => ({
                                        ...prev,
                                        layout: {
                                          ...prev.layout,
                                          back: {
                                            rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                            verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                            header: prev.layout.back?.header || prev.layout.header,
                                            ...prev.layout.back,
                                            footer: { ...(prev.layout.back?.footer || {}), strokeColor: val }
                                          }
                                        }
                                      }));
                                    }}
                                    className="w-5 h-5 rounded border cursor-pointer p-0"
                                  />
                                  <span className="text-[9px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                    {editingTemplate.layout.back?.footer?.strokeColor || '#000000'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Global Default Colors */}
                          <div className="p-2.5 bg-slate-50 dark:bg-muted/50 rounded-lg border border-slate-200 dark:border-border space-y-2">
                            <span className="text-[10px] font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider block">
                              Warna Umum (Default Semua Kata)
                            </span>
                            <div className="grid grid-cols-4 gap-2">
                              <div className="space-y-1">
                                <Label className="text-[9px] font-medium text-slate-600 dark:text-slate-300 block truncate">Warna Label (WEB/WA/ID)</Label>
                                <div className="flex items-center gap-1">
                                  <input 
                                    type="color" 
                                    value={editingTemplate.layout.back?.footer?.colorLabel || editingTemplate.accentColor || '#40916c'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTemplate(prev => ({
                                        ...prev,
                                        layout: {
                                          ...prev.layout,
                                          back: {
                                            rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                            verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                            header: prev.layout.back?.header || prev.layout.header,
                                            ...prev.layout.back,
                                            footer: { ...(prev.layout.back?.footer || {}), colorLabel: val }
                                          }
                                        }
                                      }));
                                    }}
                                    className="w-5 h-5 rounded border cursor-pointer p-0"
                                  />
                                  <span className="text-[9px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                    {editingTemplate.layout.back?.footer?.colorLabel || editingTemplate.accentColor}
                                  </span>
                                </div>
                              </div>

                              <div className="space-y-1">
                                <Label className="text-[9px] font-medium text-slate-600 dark:text-slate-300 block truncate">Warna Nilai Teks</Label>
                                <div className="flex items-center gap-1">
                                  <input 
                                    type="color" 
                                    value={editingTemplate.layout.back?.footer?.colorValue || editingTemplate.primaryTextColor || '#1b4332'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTemplate(prev => ({
                                        ...prev,
                                        layout: {
                                          ...prev.layout,
                                          back: {
                                            rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                            verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                            header: prev.layout.back?.header || prev.layout.header,
                                            ...prev.layout.back,
                                            footer: { ...(prev.layout.back?.footer || {}), colorValue: val }
                                          }
                                        }
                                      }));
                                    }}
                                    className="w-5 h-5 rounded border cursor-pointer p-0"
                                  />
                                  <span className="text-[9px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                    {editingTemplate.layout.back?.footer?.colorValue || editingTemplate.primaryTextColor}
                                  </span>
                                </div>
                              </div>

                              <div className="space-y-1">
                                <Label className="text-[9px] font-medium text-slate-600 dark:text-slate-300 block truncate">Warna Ikon</Label>
                                <div className="flex items-center gap-1">
                                  <input 
                                    type="color" 
                                    value={editingTemplate.layout.back?.footer?.colorIcon || editingTemplate.accentColor || '#40916c'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTemplate(prev => ({
                                        ...prev,
                                        layout: {
                                          ...prev.layout,
                                          back: {
                                            rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                            verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                            header: prev.layout.back?.header || prev.layout.header,
                                            ...prev.layout.back,
                                            footer: { ...(prev.layout.back?.footer || {}), colorIcon: val }
                                          }
                                        }
                                      }));
                                    }}
                                    className="w-5 h-5 rounded border cursor-pointer p-0"
                                  />
                                  <span className="text-[9px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                    {editingTemplate.layout.back?.footer?.colorIcon || editingTemplate.accentColor}
                                  </span>
                                </div>
                              </div>

                              <div className="space-y-1">
                                <Label className="text-[9px] font-medium text-slate-600 dark:text-slate-300 block truncate">Warna Pembatas (|)</Label>
                                <div className="flex items-center gap-1">
                                  <input 
                                    type="color" 
                                    value={editingTemplate.layout.back?.footer?.colorDivider || '#94a3b8'}
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      setEditingTemplate(prev => ({
                                        ...prev,
                                        layout: {
                                          ...prev.layout,
                                          back: {
                                            rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                            verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                            header: prev.layout.back?.header || prev.layout.header,
                                            ...prev.layout.back,
                                            footer: { ...(prev.layout.back?.footer || {}), colorDivider: val }
                                          }
                                        }
                                      }));
                                    }}
                                    className="w-5 h-5 rounded border cursor-pointer p-0"
                                  />
                                  <span className="text-[9px] font-mono text-slate-600 dark:text-slate-300 truncate">
                                    {editingTemplate.layout.back?.footer?.colorDivider || '#94a3b8'}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Individual Word Overrides */}
                          <div className="space-y-2 pt-1 border-t border-slate-200 dark:border-border">
                            <span className="text-[10px] font-bold text-slate-800 dark:text-slate-100 uppercase tracking-wider block">
                              Warna Khusus Per Kata / Elemen
                            </span>
                            
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                              {/* WEB BOX */}
                              <div className="p-2.5 bg-blue-50/60 dark:bg-blue-950/30 rounded-lg border border-blue-100 dark:border-blue-800 space-y-2">
                                <div className="flex items-center gap-1.5 text-blue-900 dark:text-blue-100 font-bold text-[10px]">
                                  <Globe className="w-3 h-3 text-blue-700 dark:text-blue-400" />
                                  <span>1. Elemen WEB</span>
                                </div>
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <Label className="text-[9px] text-slate-600 dark:text-slate-300">Ikon Web</Label>
                                    <input 
                                      type="color" 
                                      value={editingTemplate.layout.back?.footer?.colorWebIcon || editingTemplate.layout.back?.footer?.colorIcon || editingTemplate.accentColor || '#40916c'}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            back: {
                                              rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                              verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                              header: prev.layout.back?.header || prev.layout.header,
                                              ...prev.layout.back,
                                              footer: { ...(prev.layout.back?.footer || {}), colorWebIcon: val }
                                            }
                                          }
                                        }));
                                      }}
                                      className="w-5 h-5 rounded border cursor-pointer p-0"
                                    />
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <Label className="text-[9px] text-slate-600 dark:text-slate-300">Teks "WEB:"</Label>
                                    <input 
                                      type="color" 
                                      value={editingTemplate.layout.back?.footer?.colorWebLabel || editingTemplate.layout.back?.footer?.colorLabel || editingTemplate.accentColor || '#40916c'}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            back: {
                                              rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                              verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                              header: prev.layout.back?.header || prev.layout.header,
                                              ...prev.layout.back,
                                              footer: { ...(prev.layout.back?.footer || {}), colorWebLabel: val }
                                            }
                                          }
                                        }));
                                      }}
                                      className="w-5 h-5 rounded border cursor-pointer p-0"
                                    />
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <Label className="text-[9px] text-slate-600 dark:text-slate-300">URL Website</Label>
                                    <input 
                                      type="color" 
                                      value={editingTemplate.layout.back?.footer?.colorWebValue || editingTemplate.layout.back?.footer?.colorValue || editingTemplate.primaryTextColor || '#1b4332'}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            back: {
                                              rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                              verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                              header: prev.layout.back?.header || prev.layout.header,
                                              ...prev.layout.back,
                                              footer: { ...(prev.layout.back?.footer || {}), colorWebValue: val }
                                            }
                                          }
                                        }));
                                      }}
                                      className="w-5 h-5 rounded border cursor-pointer p-0"
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* WA BOX */}
                              <div className="p-2.5 bg-emerald-50/60 dark:bg-emerald-950/30 rounded-lg border border-emerald-100 dark:border-emerald-800 space-y-2">
                                <div className="flex items-center gap-1.5 text-emerald-900 dark:text-emerald-100 font-bold text-[10px]">
                                  <Phone className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                                  <span>2. Elemen WA</span>
                                </div>
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <Label className="text-[9px] text-slate-600 dark:text-slate-300">Ikon WA</Label>
                                    <input 
                                      type="color" 
                                      value={editingTemplate.layout.back?.footer?.colorWaIcon || editingTemplate.layout.back?.footer?.colorIcon || editingTemplate.accentColor || '#40916c'}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            back: {
                                              rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                              verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                              header: prev.layout.back?.header || prev.layout.header,
                                              ...prev.layout.back,
                                              footer: { ...(prev.layout.back?.footer || {}), colorWaIcon: val }
                                            }
                                          }
                                        }));
                                      }}
                                      className="w-5 h-5 rounded border cursor-pointer p-0"
                                    />
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <Label className="text-[9px] text-slate-600 dark:text-slate-300">Teks "WA:"</Label>
                                    <input 
                                      type="color" 
                                      value={editingTemplate.layout.back?.footer?.colorWaLabel || editingTemplate.layout.back?.footer?.colorLabel || editingTemplate.accentColor || '#40916c'}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            back: {
                                              rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                              verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                              header: prev.layout.back?.header || prev.layout.header,
                                              ...prev.layout.back,
                                              footer: { ...(prev.layout.back?.footer || {}), colorWaLabel: val }
                                            }
                                          }
                                        }));
                                      }}
                                      className="w-5 h-5 rounded border cursor-pointer p-0"
                                    />
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <Label className="text-[9px] text-slate-600 dark:text-slate-300">Nomor WA</Label>
                                    <input 
                                      type="color" 
                                      value={editingTemplate.layout.back?.footer?.colorWaValue || editingTemplate.layout.back?.footer?.colorValue || editingTemplate.primaryTextColor || '#1b4332'}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            back: {
                                              rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                              verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                              header: prev.layout.back?.header || prev.layout.header,
                                              ...prev.layout.back,
                                              footer: { ...(prev.layout.back?.footer || {}), colorWaValue: val }
                                            }
                                          }
                                        }));
                                      }}
                                      className="w-5 h-5 rounded border cursor-pointer p-0"
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* ID BOX */}
                              <div className="p-2.5 bg-purple-50/60 dark:bg-purple-950/30 rounded-lg border border-purple-100 dark:border-purple-800 space-y-2">
                                <div className="flex items-center gap-1.5 text-purple-900 dark:text-purple-100 font-bold text-[10px]">
                                  <Shield className="w-3 h-3 text-purple-700 dark:text-purple-400" />
                                  <span>3. Elemen ID</span>
                                </div>
                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <Label className="text-[9px] text-slate-600 dark:text-slate-300">Ikon ID</Label>
                                    <input 
                                      type="color" 
                                      value={editingTemplate.layout.back?.footer?.colorIdIcon || editingTemplate.layout.back?.footer?.colorIcon || editingTemplate.accentColor || '#40916c'}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            back: {
                                              rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                              verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                              header: prev.layout.back?.header || prev.layout.header,
                                              ...prev.layout.back,
                                              footer: { ...(prev.layout.back?.footer || {}), colorIdIcon: val }
                                            }
                                          }
                                        }));
                                      }}
                                      className="w-5 h-5 rounded border cursor-pointer p-0"
                                    />
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <Label className="text-[9px] text-slate-600 dark:text-slate-300">Teks "ID:"</Label>
                                    <input 
                                      type="color" 
                                      value={editingTemplate.layout.back?.footer?.colorIdLabel || editingTemplate.layout.back?.footer?.colorLabel || editingTemplate.accentColor || '#40916c'}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            back: {
                                              rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                              verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                              header: prev.layout.back?.header || prev.layout.header,
                                              ...prev.layout.back,
                                              footer: { ...(prev.layout.back?.footer || {}), colorIdLabel: val }
                                            }
                                          }
                                        }));
                                      }}
                                      className="w-5 h-5 rounded border cursor-pointer p-0"
                                    />
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <Label className="text-[9px] text-slate-600 dark:text-slate-300">Kode ID Kartu</Label>
                                    <input 
                                      type="color" 
                                      value={editingTemplate.layout.back?.footer?.colorIdValue || editingTemplate.layout.back?.footer?.colorValue || editingTemplate.primaryTextColor || '#1b4332'}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setEditingTemplate(prev => ({
                                          ...prev,
                                          layout: {
                                            ...prev.layout,
                                            back: {
                                              rules: prev.layout.back?.rules || { x: 16, y: 46, right: 90, fontSize: 5.6 },
                                              verifyBadge: prev.layout.back?.verifyBadge || { x: 236, y: 44, w: 68, h: 72, show: true },
                                              header: prev.layout.back?.header || prev.layout.header,
                                              ...prev.layout.back,
                                              footer: { ...(prev.layout.back?.footer || {}), colorIdValue: val }
                                            }
                                          }
                                        }));
                                      }}
                                      className="w-5 h-5 rounded border cursor-pointer p-0"
                                    />
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Live Interactive Preview (5 Cols - Always in viewport) */}
            <div className="lg:col-span-5 xl:col-span-5 h-full overflow-y-auto p-4 sm:p-5 bg-slate-50 dark:bg-muted/50 flex flex-col justify-between space-y-3">
              {/* Top Control Bar for Preview */}
              <div className="bg-white dark:bg-card p-3 rounded-xl border border-slate-200 dark:border-border shadow-sm flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-slate-100">
                  <Eye className="w-4 h-4 text-emerald-700 dark:text-emerald-400 animate-pulse" />
                  <span>Live Preview</span>
                </div>
                <div className="flex items-center gap-2">
                  {/* Zoom selector */}
                  <div className="flex items-center bg-slate-100 dark:bg-muted rounded-lg p-0.5 border border-slate-200 dark:border-border">
                    <button
                      type="button"
                      onClick={() => setPreviewZoom(0.95)}
                      className={`px-2 py-0.5 text-[10px] font-bold rounded ${previewZoom <= 0.95 ? 'bg-white dark:bg-card text-slate-800 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
                      title="Skala 95%"
                    >
                      95%
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewZoom(1.1)}
                      className={`px-2 py-0.5 text-[10px] font-bold rounded ${previewZoom === 1.1 ? 'bg-white dark:bg-card text-slate-800 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
                      title="Skala 110%"
                    >
                      110%
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewZoom(1.25)}
                      className={`px-2 py-0.5 text-[10px] font-bold rounded ${previewZoom >= 1.25 ? 'bg-white dark:bg-card text-slate-800 dark:text-slate-100 shadow-xs' : 'text-slate-600 dark:text-slate-300'}`}
                      title="Skala 125%"
                    >
                      125%
                    </button>
                  </div>

                  {/* Side switch */}
                  <div className="flex items-center bg-slate-100 dark:bg-muted rounded-lg p-0.5 border border-slate-200 dark:border-border">
                    <button
                      type="button"
                      onClick={() => setPreviewSide('front')}
                      className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all ${
                        previewSide === 'front' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                      }`}
                    >
                      Depan
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewSide('back')}
                      className={`px-2.5 py-1 text-xs font-bold rounded-md transition-all ${
                        previewSide === 'back' ? 'bg-emerald-700 text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                      }`}
                    >
                      Belakang
                    </button>
                  </div>
                </div>
              </div>

              {/* Card Container */}
              <div className="flex-1 min-h-[250px] bg-slate-200 dark:bg-muted/60 rounded-2xl border-2 border-dashed border-slate-300/80 dark:border-border p-4 flex items-center justify-center overflow-auto shadow-inner">
                <div 
                  className="shrink-0 transition-transform duration-150 ease-out shadow-2xl rounded-xl overflow-hidden border border-slate-300 dark:border-border"
                  style={{ transform: `scale(${previewZoom})`, transformOrigin: 'center center' }}
                >
                  {previewSide === 'front' ? (
                    <DynamicCardFront 
                      config={editingTemplate}
                      studentName="MUHAMMAD AL FATIH"
                      nisOrCode="1234567890"
                      nisLabel="NISN"
                      idSantri="25.02.0001"
                      classNameLabel="VII-A"
                      tingkat="SMPITA"
                      academicYear="2026/2027"
                    />
                  ) : (
                    <DynamicCardBack 
                      config={editingTemplate}
                      cardIdCode="IC-SMP-2026-0001"
                      websiteUrl="https://ic-attauhid.ponpes.id/"
                      whatsappNumber="085268680049"
                    />
                  )}
                </div>
              </div>
            </div>
          </div>

          <DialogFooter className="p-3 px-6 bg-slate-100 dark:bg-muted border-t border-slate-200 dark:border-border flex sm:flex-row items-center justify-between gap-3 shrink-0">
            <div className="text-xs text-slate-600 dark:text-slate-300 hidden sm:flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Live Preview Sync Aktif
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
              <Button 
                type="button" 
                variant="outline" 
                onClick={() => setIsDialogOpen(false)}
                disabled={isSaving}
                className="rounded-xl h-9 text-xs"
              >
                Batal
              </Button>
              {editingTemplate.id && (
                <Button 
                  type="button" 
                  variant="outline"
                  onClick={openSaveAsModal}
                  disabled={isSaving}
                  className="bg-amber-50 dark:bg-amber-950/30 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-amber-900 dark:text-amber-100 border-amber-300 dark:border-amber-800 font-bold gap-1.5 rounded-xl h-9 text-xs"
                  title="Simpan konfigurasi ini sebagai template baru (Save As) tanpa menimpa template yang lama"
                >
                  <Copy className="w-3.5 h-3.5 text-amber-700 dark:text-amber-300" />
                  Simpan Template Baru (Save As)
                </Button>
              )}
              <Button 
                type="button" 
                onClick={handleSave}
                disabled={isSaving}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold gap-2 rounded-xl h-9 text-xs shadow-md"
              >
                {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {editingTemplate.id ? 'Simpan Perubahan' : 'Simpan Template'}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Save As (Template Baru) Dialog */}
      <Dialog open={saveAsModalOpen} onOpenChange={setSaveAsModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900 dark:text-slate-50">
              <Copy className="w-5 h-5 text-amber-700 dark:text-amber-400" /> Simpan Sebagai Template Baru (Save As)
            </DialogTitle>
            <DialogDescription>
              Tentukan nama untuk template kartu baru ini. Template lama <strong className="text-slate-800 dark:text-slate-100">"{originalTemplateName}"</strong> tidak akan berubah.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200">Nama Template Baru *</Label>
              <Input
                value={saveAsName}
                onChange={(e) => setSaveAsName(e.target.value)}
                placeholder="Contoh: KARTU 2 (HIJAU EMAS)"
                className="font-semibold text-slate-900 dark:text-slate-50 uppercase"
                autoFocus
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setSaveAsModalOpen(false)} className="rounded-xl">
              Batal
            </Button>
            <Button 
              onClick={handleConfirmSaveAs}
              disabled={isSaving || !saveAsName.trim()}
              className="bg-amber-600 hover:bg-amber-700 text-white font-bold gap-1.5 rounded-xl"
            >
              {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Simpan Sebagai Baru
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Duplicate Template Dialog */}
      <Dialog open={duplicateModalOpen} onOpenChange={setDuplicateModalOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-slate-900 dark:text-slate-50">
              <Copy className="w-5 h-5 text-emerald-700 dark:text-emerald-400" /> Salin / Duplikat Template
            </DialogTitle>
            <DialogDescription>
              Buat salinan template <strong className="text-slate-800 dark:text-slate-100">"{duplicateTemplate?.name}"</strong> dengan nama baru.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-slate-700 dark:text-slate-200">Nama Template Hasil Salinan *</Label>
              <Input
                value={duplicateName}
                onChange={(e) => setDuplicateName(e.target.value)}
                placeholder="Contoh: KARTU 2"
                className="font-semibold text-slate-900 dark:text-slate-50 uppercase"
                autoFocus
              />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDuplicateModalOpen(false)} className="rounded-xl">
              Batal
            </Button>
            <Button 
              onClick={handleConfirmDuplicate}
              disabled={isSaving || !duplicateName.trim()}
              className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold gap-1.5 rounded-xl"
            >
              {isSaving ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Copy className="w-4 h-4" />}
              Buat Salinan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={!!deleteConfirmId} onOpenChange={() => setDeleteConfirmId(null)}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-700 dark:text-red-400">
              <AlertCircle className="w-5 h-5" /> Hapus Template?
            </DialogTitle>
            <DialogDescription>
              Apakah Anda yakin ingin menghapus template kartu ini? Template ini tidak akan lagi muncul pada menu cetak kartu santri.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)} className="rounded-xl">
              Batal
            </Button>
            <Button 
              variant="destructive" 
              onClick={() => deleteConfirmId && handleDelete(deleteConfirmId)}
              className="rounded-xl font-bold"
            >
              Ya, Hapus Template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
