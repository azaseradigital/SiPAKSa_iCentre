import React, { useState } from 'react';
import BulkQrGenerator from '@/components/BulkQrGenerator';
import { ExamCardGenerator } from '@/components/ExamCardGenerator';
import { useStudentData } from '@/hooks/useStudentData';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { formatInstitution } from '@/lib/utils';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { CreditCard, FileCheck, GraduationCap } from 'lucide-react';

const GenerateQrPage = () => {
  const { allStudentsList, loading } = useStudentData({ includeInactive: false }); // Hanya santri aktif
  const { role, position, institution } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('id-card');

  const isKepsek = React.useMemo(() => {
    return (role === 'kepala_sekolah' || position === 'Kepala Sekolah') && role !== 'admin' && role !== 'super_admin';
  }, [role, position]);

  const filteredStudentsList = React.useMemo(() => {
    if (isKepsek && institution) {
      return allStudentsList.filter(s => formatInstitution(s.tingkat) === institution);
    }
    return allStudentsList;
  }, [allStudentsList, isKepsek, institution]);

  if (loading) {
    return (
      <div className="container mx-auto p-4 md:p-8 space-y-6">
        <Card>
          <CardHeader>
            <Skeleton className="h-6 w-1/2" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-64 w-full" />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
            <GraduationCap className="w-8 h-8 text-emerald-700" />
            Pusat Cetak Kartu Santri & Ujian
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Buat dan cetak kartu pelajar/santri resmi dengan QR Code, serta kartu tanda peserta ujian resmi.
          </p>
        </div>
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-6">
        <div className="border-b border-slate-200 pb-2">
          <TabsList className="w-full">
            <TabsTrigger
              value="id-card"
              
            >
              <CreditCard className="w-4 h-4" />
              Kartu Pelajar / Santri (ID Card)
            </TabsTrigger>

            <TabsTrigger
              value="exam-card"
              
            >
              <FileCheck className="w-4 h-4 text-amber-300" />
              Kartu Peserta Ujian (Exam Card)
            </TabsTrigger>
          </TabsList>
        </div>

        {/* Tab 1: Kartu Santri */}
        <TabsContent value="id-card" className="mt-0 focus-visible:outline-none">
          <BulkQrGenerator 
            allStudents={filteredStudentsList}
            isKepsek={isKepsek}
          />
        </TabsContent>

        {/* Tab 2: Kartu Ujian */}
        <TabsContent value="exam-card" className="mt-0 focus-visible:outline-none">
          <ExamCardGenerator
            allStudents={filteredStudentsList}
            isKepsek={isKepsek}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default GenerateQrPage;