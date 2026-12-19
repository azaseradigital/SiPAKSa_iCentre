import React from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BarChart3, ClipboardCheck, GraduationCap, ShieldAlert, Target, Users } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { PageHeader, PageShell, SectionCard } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  KEDISIPLINAN_HINT_DENIED,
  getKedisiplinanAccess,
} from '@/lib/kedisiplinanAccess';
import { RingkasanSection } from './RingkasanSection';
import { SantriTab } from './SantriTab';
import { GuruTab } from './GuruTab';
import { Evaluasi90HariSection } from './Evaluasi90HariSection';

const TAB_VALID = ['ringkasan', 'santri', 'guru', 'evaluasi'] as const;
type TabKedisiplinan = (typeof TAB_VALID)[number];

export default function KedisiplinanPage() {
  const { role, position, roles, positions, loading } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const access = getKedisiplinanAccess({ role, position, roles, positions });

  const tabParam = searchParams.get('tab');
  const tab: TabKedisiplinan = (TAB_VALID as readonly string[]).includes(tabParam || '')
    ? (tabParam as TabKedisiplinan)
    : 'ringkasan';

  const gantiTab = (value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value === 'ringkasan') next.delete('tab');
    else next.set('tab', value);
    setSearchParams(next, { replace: true });
  };

  if (loading) {
    return (
      <PageShell width="default">
        <p className="py-16 text-center text-sm text-muted-foreground">Memuat…</p>
      </PageShell>
    );
  }

  return (
    <PageShell width="default">
      <PageHeader
        icon={ClipboardCheck}
        eyebrow="Kepengasuhan"
        title="Kedisiplinan"
        description="Kurikulum Adab dan pembinaan karakter: asesmen adab serta pendampingan santri, keteladanan guru, dan rekap disiplin dari data yang sudah tercatat. Bersifat pembinaan, bukan peringkat."
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/pelanggaran">
              <ShieldAlert className="mr-1.5 h-4 w-4" aria-hidden="true" />
              Pelanggaran &amp; Disiplin
            </Link>
          </Button>
        }
      />

      {!access.allowed ? (
        <SectionCard>
          <p className="py-8 text-center text-sm text-muted-foreground">
            {KEDISIPLINAN_HINT_DENIED}
          </p>
        </SectionCard>
      ) : (
        <Tabs value={tab} onValueChange={gantiTab} className="space-y-4">
          <TabsList className="h-auto flex-wrap">
            <TabsTrigger value="ringkasan" className="gap-1.5">
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              Ringkasan
            </TabsTrigger>
            <TabsTrigger value="santri" className="gap-1.5">
              <Users className="h-4 w-4" aria-hidden="true" />
              Santri
            </TabsTrigger>
            <TabsTrigger value="guru" className="gap-1.5">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              Guru &amp; PTK
            </TabsTrigger>
            <TabsTrigger value="evaluasi" className="gap-1.5">
              <Target className="h-4 w-4" aria-hidden="true" />
              Evaluasi 90 Hari
            </TabsTrigger>
          </TabsList>

          <TabsContent value="ringkasan" className="mt-0">
            <RingkasanSection />
          </TabsContent>

          <TabsContent value="santri" className="mt-0">
            <SantriTab access={access} />
          </TabsContent>

          <TabsContent value="guru" className="mt-0">
            <GuruTab access={access} />
          </TabsContent>

          <TabsContent value="evaluasi" className="mt-0">
            <Evaluasi90HariSection access={access} />
          </TabsContent>
        </Tabs>
      )}
    </PageShell>
  );
}
