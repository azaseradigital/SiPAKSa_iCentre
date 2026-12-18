import React, { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Plus, X, User, Shield, Briefcase } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { ROLE_OPTIONS, POSITION_OPTIONS, getRoleLabel, getRoleColor } from '@/config/rolesConfig';

interface UserData {
  id: string;
  name: string;
  email: string;
  role: string;
  roles?: string[];
  position?: string;
  positions?: string[];
  permissions: string[];
  asramaAccess: string[];
  isActive: boolean;
  lastLogin?: string;
}

interface MultiRoleEditorProps {
  user: UserData;
  onSave: (user: UserData) => void;
  onCancel: () => void;
}

const availableRoles = ROLE_OPTIONS;
const availablePositions = POSITION_OPTIONS;

export const MultiRoleEditor: React.FC<MultiRoleEditorProps> = ({ user, onSave, onCancel }) => {
  const [editedUser, setEditedUser] = useState<UserData>({
    ...user,
    roles: user.roles || [],
    positions: user.positions || []
  });
  const { toast } = useToast();

  const removeRole = (roleToRemove: string) => {
    setEditedUser(prev => ({
      ...prev,
      roles: prev.roles?.filter(role => role !== roleToRemove) || []
    }));
  };

  const removePosition = (positionToRemove: string) => {
    setEditedUser(prev => ({
      ...prev,
      positions: prev.positions?.filter(pos => pos !== positionToRemove) || []
    }));
  };

  const handleSave = () => {
    // Validate that user has at least one role
    if (!editedUser.role) {
      toast({
        title: 'Error',
        description: 'User harus memiliki minimal satu role utama.',
        variant: 'destructive'
      });
      return;
    }

    // Clean up duplicates
    const cleanedUser = {
      ...editedUser,
      roles: Array.from(new Set((editedUser.roles || []).filter(r => r !== editedUser.role))),
      positions: Array.from(new Set((editedUser.positions || []).filter(p => p !== editedUser.position)))
    };

    onSave(cleanedUser);
    toast({
      title: 'Berhasil',
      description: 'Role dan jabatan user berhasil diperbarui!'
    });
  };

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <User className="h-5 w-5" />
          Edit Role & Jabatan: {user.name}
        </CardTitle>
        <CardDescription>
          Kelola multiple role dan jabatan untuk pengguna ini
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Basic Info */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label>Nama</Label>
            <Input 
              value={editedUser.name} 
              onChange={(e) => setEditedUser(prev => ({ ...prev, name: e.target.value }))}
            />
          </div>
          <div>
            <Label>Email</Label>
            <Input 
              value={editedUser.email} 
              onChange={(e) => setEditedUser(prev => ({ ...prev, email: e.target.value }))}
            />
          </div>
        </div>

        {/* Primary Role */}
        <div>
          <Label className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Role Utama
          </Label>
          <Select 
            value={editedUser.role} 
            onValueChange={(value) => setEditedUser(prev => ({ ...prev, role: value }))}
          >
            <SelectTrigger>
              <SelectValue placeholder="Pilih role utama" />
            </SelectTrigger>
            <SelectContent className="z-[1000]">
              {availableRoles.map(role => (
                <SelectItem key={role.value} value={role.value}>
                  <div className="flex items-center gap-2">
                    <div className={`w-3 h-3 rounded-full ${role.color}`}></div>
                    {role.label}
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Additional Roles */}
        <div>
          <Label className="flex items-center gap-2">
            <Shield className="h-4 w-4" />
            Role Tambahan
          </Label>
          <div className="mb-2">
            <Select 
              onValueChange={(value) => {
                if (value && value !== '__placeholder__' && !editedUser.roles?.includes(value) && value !== editedUser.role) {
                  setEditedUser(prev => ({
                    ...prev,
                    roles: [...(prev.roles || []), value]
                  }));
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Tambah role..." />
              </SelectTrigger>
              <SelectContent className="z-[1000]">
                {availableRoles
                  .filter(role => role.value !== editedUser.role && !editedUser.roles?.includes(role.value))
                  .map(role => (
                    <SelectItem key={role.value} value={role.value}>
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${role.color}`}></div>
                        {role.label}
                      </div>
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap gap-2">
            {editedUser.roles?.map(role => (
              <Badge key={role} variant="secondary" className="flex items-center gap-1">
                <div className={`w-2 h-2 rounded-full ${getRoleColor(role)}`}></div>
                {getRoleLabel(role)}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-4 w-4 p-0 ml-1"
                  onClick={() => removeRole(role)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </Badge>
            ))}
          </div>
        </div>

        {/* Primary Position */}
        <div>
          <Label className="flex items-center gap-2">
            <Briefcase className="h-4 w-4" />
            Jabatan Utama
          </Label>
          <Select 
            value={editedUser.position || undefined}
            onValueChange={(value) => setEditedUser(prev => ({ ...prev, position: value }))}
          >
            <SelectTrigger>
              <SelectValue placeholder="Pilih jabatan utama" />
            </SelectTrigger>
            <SelectContent className="z-[1000]">
              {availablePositions.map(position => (
                <SelectItem key={position} value={position}>
                  {position}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Additional Positions */}
        <div>
          <Label className="flex items-center gap-2">
            <Briefcase className="h-4 w-4" />
            Jabatan Tambahan
          </Label>
          <div className="mb-2">
            <Select 
              onValueChange={(value) => {
                if (value && value !== '__placeholder__' && !editedUser.positions?.includes(value) && value !== editedUser.position) {
                  setEditedUser(prev => ({
                    ...prev,
                    positions: [...(prev.positions || []), value]
                  }));
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue placeholder="Tambah jabatan..." />
              </SelectTrigger>
              <SelectContent className="z-[1000]">
                {availablePositions
                  .filter(pos => pos !== editedUser.position && !editedUser.positions?.includes(pos))
                  .map(position => (
                    <SelectItem key={position} value={position}>
                      {position}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap gap-2">
            {editedUser.positions?.map(position => (
              <Badge key={position} variant="outline" className="flex items-center gap-1">
                {position}
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-4 w-4 p-0 ml-1"
                  onClick={() => removePosition(position)}
                >
                  <X className="h-3 w-3" />
                </Button>
              </Badge>
            ))}
          </div>
        </div>

        {/* Permissions Summary */}
        <div>
          <Label>Ringkasan Akses</Label>
          <Textarea 
            value={`Role Utama: ${getRoleLabel(editedUser.role)}
Role Tambahan: ${editedUser.roles?.map(r => getRoleLabel(r)).join(', ') || 'Tidak ada'}
Jabatan Utama: ${editedUser.position || 'Tidak ada'}
Jabatan Tambahan: ${editedUser.positions?.join(', ') || 'Tidak ada'}
Akses Asrama: ${(editedUser.asramaAccess || []).length > 0 ? (editedUser.asramaAccess || []).join(', ') : 'Tidak ada'}`}
            readOnly
            rows={6}
            className="text-sm"
          />
        </div>

        {/* Action Buttons */}
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>
            Batal
          </Button>
          <Button onClick={handleSave}>
            Simpan Perubahan
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};