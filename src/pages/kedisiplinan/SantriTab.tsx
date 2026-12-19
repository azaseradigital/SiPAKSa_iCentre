import React from 'react';
import { ClipboardCheck, HeartHandshake } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useStudentData } from '@/hooks/useStudentData';
import type { KedisiplinanAccess } from '@/lib/kedisiplinanAccess';
import { AsesmenAdabSection } from './AsesmenAdabSection';
import { PendampinganSection } from './PendampinganSection';

interface Props {
  access: KedisiplinanAccess;
}

export function SantriTab({ access }: Props) {
  const { students, institutions } = useStudentData();

  return (
    <Tabs defaultValue="asesmen" className="space-y-4">
      <TabsList>
        <TabsTrigger value="asesmen" className="gap-1.5">
          <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          Asesmen Adab
        </TabsTrigger>
        <TabsTrigger value="pendampingan" className="gap-1.5">
          <HeartHandshake className="h-4 w-4" aria-hidden="true" />
          Pendampingan
        </TabsTrigger>
      </TabsList>

      <TabsContent value="asesmen" className="mt-0">
        <AsesmenAdabSection
          access={access}
          students={students}
          institutions={institutions}
        />
      </TabsContent>

      <TabsContent value="pendampingan" className="mt-0">
        <PendampinganSection access={access} students={students} />
      </TabsContent>
    </Tabs>
  );
}
