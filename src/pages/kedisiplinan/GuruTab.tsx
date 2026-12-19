import React from 'react';
import { ClipboardList, GraduationCap } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { KedisiplinanAccess } from '@/lib/kedisiplinanAccess';
import { KeteladananSection } from './KeteladananSection';
import { RekapGuruSection } from './RekapGuruSection';

interface Props {
  access: KedisiplinanAccess;
}

export function GuruTab({ access }: Props) {
  return (
    <Tabs defaultValue="keteladanan" className="space-y-4">
      <TabsList>
        <TabsTrigger value="keteladanan" className="gap-1.5">
          <GraduationCap className="h-4 w-4" aria-hidden="true" />
          Keteladanan Guru
        </TabsTrigger>
        <TabsTrigger value="rekap" className="gap-1.5">
          <ClipboardList className="h-4 w-4" aria-hidden="true" />
          Rekap Disiplin
        </TabsTrigger>
      </TabsList>

      <TabsContent value="keteladanan" className="mt-0">
        <KeteladananSection access={access} />
      </TabsContent>

      <TabsContent value="rekap" className="mt-0">
        <RekapGuruSection />
      </TabsContent>
    </Tabs>
  );
}
