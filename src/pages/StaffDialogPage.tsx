import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { 
  sendMessage, 
  subscribeToMessages, 
  subscribeToConversations, 
  getOrCreateConversation,
  markMessageAsRead,
  clearUnreadCount,
  deleteMessage,
  Message,
  Conversation
} from '@/services/staffChatService';
// Percakapan staf kini berada di Cloudflare D1; akses data sepenuhnya lewat
// staffChatService/userProfileService, jadi tidak ada lagi import firebase/database.
import { getUserProfile, listUserProfiles } from '@/services/userProfileService';
import { getStudents } from '@/services/globalStudentCache';
import { dormitoriesApi } from '@/services/sipaksaApi';
import { 
  MessageSquare, 
  Send, 
  User, 
  Search, 
  Plus, 
  X, 
  ArrowLeft,
  Loader2,
  Check,
  CheckCheck,
  MessageSquarePlus,
  Users,
  Megaphone,
  Trash2
} from 'lucide-react';
import styles from './StaffDialog.module.css';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';

// Helper to clean and extract significant name words to prevent false matches (like empty string .includes() bug)
const honorifics = new Set([
  'ustadz', 'ustdaz', 'ust', 'ustd', 'akh', 'akhi', 'abu', 'ummu', 'lc', 
  'pd', 'mpd', 'se', 'sm', 'spd', 'spdi', 'h', 'hj', 'haji', 'guru', 
  'admin', 'staff', 'staf', 'wali', 'santri', 'mta', 'sdita'
]);

const getSignificantWords = (name: string): string[] => {
  if (!name) return [];
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map(w => w.trim())
    .filter(w => w.length > 2 && !honorifics.has(w));
};

const hasMatchingNameWords = (fullNameA: string, fullNameB: string): boolean => {
  const wordsA = getSignificantWords(fullNameA);
  const wordsB = getSignificantWords(fullNameB);
  if (wordsA.length === 0 || wordsB.length === 0) return false;
  return wordsA.some(w => wordsB.includes(w));
};

export default function StaffDialogPage() {
  const { currentUser, role, displayName } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  const [searchParams] = useSearchParams();
  const chatWithName = searchParams.get('chatWith');
  const [chatWithProcessed, setChatWithProcessed] = useState(false);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversation, setActiveConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [showNewChatModal, setShowNewChatModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [parentSantriIds, setParentSantriIds] = useState<string[]>([]);
  const [childrenInfo, setChildrenInfo] = useState<any[]>([]);
  const [asramaList, setAsramaList] = useState<any[]>([]);

  // Fetch parent's children info and asrama list
  useEffect(() => {
    if (!currentUser || role !== 'ortu') return;

    // 1. Get parent's santriIds from Firestore users
    getUserProfile(currentUser.uid).then(async (userData) => {
      if (userData) {
        const ids: string[] = Array.isArray(userData.santriIds)
          ? userData.santriIds
          : (userData.santriId ? [String(userData.santriId)] : []);
        setParentSantriIds(ids);

        // 2. Fetch each child's details (guruHalaqah, dormitory) dari Cloudflare D1
        if (ids.length > 0) {
          try {
            const allStuds = await getStudents({ includeInactive: true });
            const children = allStuds.filter(s => ids.includes(s.id)) as any[];
            setChildrenInfo(children);
          } catch (err) {
            console.warn('Gagal mengambil data anak wali santri:', err);
          }
        }
      }
    });

    // 3. OPTIMIZED: Asrama list - one-time fetch (jarang berubah)
    dormitoriesApi.list({ includeInactive: true })
      .then(list => setAsramaList(list as any[]))
      .catch(err => console.warn('Gagal mengambil daftar asrama dari D1:', err));
  }, [currentUser, role]);

  // Helper: check if a staff user is related to any of parent's children
  const isStaffRelatedToChildren = (userDisplayName: string, userNama: string): boolean => {
    if (role === 'ortu' && childrenInfo.length === 0) return false;
    
    for (const child of childrenInfo) {
      const guruHalaqahName = child.guruHalaqah || '';
      const dormitoryName = child.dormitory || '';
      const activeAsrama = asramaList.find(a =>
        (a.name || '').toLowerCase().trim() === dormitoryName.toLowerCase().trim() ||
        (a.code || '').toLowerCase().trim() === dormitoryName.toLowerCase().trim()
      );
      const musyrifName = activeAsrama ? (activeAsrama.musyrif || '') : '';
      
      const isGuru = guruHalaqahName && (
        hasMatchingNameWords(userDisplayName, guruHalaqahName) ||
        hasMatchingNameWords(userNama, guruHalaqahName)
      );
      
      const isMusyrif = musyrifName && (
        hasMatchingNameWords(userDisplayName, musyrifName) ||
        hasMatchingNameWords(userNama, musyrifName)
      );
      
      if (isGuru || isMusyrif) return true;
    }
    return false;
  };

  // Subscribe to user's conversations
  useEffect(() => {
    if (!currentUser) return;
    const unsubscribe = subscribeToConversations(currentUser.uid, (data) => {
      if (role === 'ortu') {
        let filteredData = data.filter(c => c.id !== 'group_general' && c.id !== 'announcement_channel');
        
        // Removed strict parent filter here so they don't lose chat history if teachers change.
        setConversations(filteredData);
      } else {
        setConversations(data);
      }
    });
    return () => unsubscribe();
  }, [currentUser, role, childrenInfo, asramaList, allUsers]);

  // OPTIMIZED: Users list - one-time fetch (untuk new chat modal)
  useEffect(() => {
    listUserProfiles()
      .then((usersList) => setAllUsers(usersList as any))
      .catch(() => setAllUsers([]))
      .finally(() => setLoadingUsers(false));
  }, []);

  // Handle URL parameter chatWith
  useEffect(() => {
    if (chatWithName && allUsers.length > 0 && !chatWithProcessed) {
      setSearchQuery(chatWithName);
      setShowNewChatModal(true);
      setChatWithProcessed(true);
    }
  }, [chatWithName, allUsers.length, chatWithProcessed]);

  // Subscribe to messages when active conversation changes
  useEffect(() => {
    if (!activeConversation) {
      setMessages([]);
      return;
    }
    const unsubscribe = subscribeToMessages(activeConversation.id, (data) => {
      setMessages(data);
      
      // Mark unread messages as read
      if (currentUser) {
        data.forEach(msg => {
          if (!msg.read && msg.senderId !== currentUser.uid) {
            markMessageAsRead(activeConversation.id, msg.id);
          }
        });
        
        // Clear unread count for this user
        clearUnreadCount(activeConversation.id, currentUser.uid).catch(err => 
          console.error('Failed to clear unread count:', err)
        );
      }
    });
    return () => unsubscribe();
  }, [activeConversation, currentUser]);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim() || !activeConversation || !currentUser) return;

    const text = inputText.trim();
    setInputText('');
    
    try {
      await sendMessage(
        activeConversation.id, 
        currentUser.uid, 
        displayName || currentUser.displayName || 'Staff', 
        text
      );
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!activeConversation) return;
    const confirmed = await confirm({
      title: 'Hapus pesan ini?',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;
    
    try {
      await deleteMessage(activeConversation.id, messageId);
    } catch (error) {
      console.error('Failed to delete message:', error);
    }
  };

  const startNewChat = async (user: any) => {
    if (!currentUser || !user.uid) return;
    
    try {
      const convId = await getOrCreateConversation(
        { uid: currentUser.uid, name: displayName || currentUser.displayName || 'Staff' },
        { uid: user.uid, name: user.displayName || user.nama || 'Pengguna' }
      );
      
      setShowNewChatModal(false);
      setSearchQuery('');
      
      // Open the conversation immediately
      const existingConv = conversations.find(c => c.id === convId);
      if (existingConv) {
        setActiveConversation(existingConv);
      } else {
        // Build a minimal conversation object so the user is taken to the chat right away
        setActiveConversation({
          id: convId,
          participants: {
            [currentUser.uid]: true,
            [user.uid]: true,
          },
          participantNames: {
            [currentUser.uid]: displayName || currentUser.displayName || 'Staff',
            [user.uid]: user.displayName || user.nama || 'Pengguna',
          },
          lastMessage: '',
          lastTimestamp: 0,
        });
      }
    } catch (error) {
      console.error('Failed to create conversation:', error);
    }
  };

  const getOtherParticipantName = (conv: Conversation) => {
    if (conv.id === 'group_general') return 'Grup Staf Umum';
    if (conv.id === 'announcement_channel') return 'Pengumuman Kepsek';
    if (!currentUser) return 'Unknown';
    const otherUid = Object.keys(conv.participantNames || {}).find(uid => uid !== currentUser.uid);
    if (!otherUid) return 'Unknown';
    
    // Look up in allUsers to get the latest/real name
    const foundUser = allUsers.find(u => u.uid === otherUid);
    if (foundUser) {
      return foundUser.displayName || foundUser.nama || conv.participantNames[otherUid] || 'Unknown';
    }
    
    return conv.participantNames[otherUid] || 'Unknown';
  };

  const getStaffSubLabel = (user: any) => {
    if (role !== 'ortu' || childrenInfo.length === 0) return user.position || user.role || 'Staff';
    
    const userDisplayName = user.displayName || '';
    const userNama = user.nama || '';
    const labels: string[] = [];

    for (const child of childrenInfo) {
      const guruHalaqahName = child.guruHalaqah || '';
      const dormitoryName = child.dormitory || '';
      const activeAsrama = asramaList.find(a =>
        (a.name || '').toLowerCase().trim() === dormitoryName.toLowerCase().trim() ||
        (a.code || '').toLowerCase().trim() === dormitoryName.toLowerCase().trim()
      );
      const musyrifName = activeAsrama ? (activeAsrama.musyrif || '') : '';
      
      const isGuru = guruHalaqahName && (
        hasMatchingNameWords(userDisplayName, guruHalaqahName) ||
        hasMatchingNameWords(userNama, guruHalaqahName)
      );
      
      const isMusyrif = musyrifName && (
        hasMatchingNameWords(userDisplayName, musyrifName) ||
        hasMatchingNameWords(userNama, musyrifName)
      );
      
      if (isGuru) labels.push(`Guru Tahfizh ${child.nama || 'Anak'}`);
      if (isMusyrif) labels.push(`Musyrif ${child.dormitory || 'Asrama'} (${child.nama || 'Anak'})`);
    }

    if (labels.length > 0) return labels.join(', ');
    return user.position || user.role || 'Staff';
  };

  const filteredStaff = allUsers.filter(u => {
    if (!u.uid || u.uid === currentUser?.uid) return false;
    
    // Parents (ortu) can only message staff/teachers (role !== 'ortu')
    if (role === 'ortu') {
      if (u.role === 'ortu') return false;
      
      const userDisplayName = (u.displayName || '');
      const userNama = (u.nama || '');
      const matchesQuery = chatWithName && (
        userDisplayName.toLowerCase().includes(chatWithName.toLowerCase()) ||
        userNama.toLowerCase().includes(chatWithName.toLowerCase()) ||
        hasMatchingNameWords(userDisplayName, chatWithName) ||
        hasMatchingNameWords(userNama, chatWithName)
      );

      // If we have childrenInfo, restrict to guruHalaqah and dormitory musyrif of any child, OR if they matched the URL search query (Wali Kelas)
      if (childrenInfo.length > 0) {
        if (!isStaffRelatedToChildren(userDisplayName, userNama) && !matchesQuery) {
          return false;
        }
      } else if (!matchesQuery) {
        // If childrenInfo is still empty, do not show any staff yet for parents to preserve privacy
        return false;
      }
    }
    
    const userSearchString = (u.displayName || u.nama || '').toLowerCase();
    const query = searchQuery.toLowerCase();
    
    if (chatWithName && searchQuery === chatWithName) {
      return userSearchString.includes(query) || hasMatchingNameWords(userSearchString, query);
    }
    
    return userSearchString.includes(query);
  });

  const canSend = activeConversation?.id !== 'announcement_channel' || 
    ['admin', 'kepala_sekolah', 'super_admin'].includes(role || '');

  return (
    <div className={styles.container}>
      {/* Sidebar / Conversation List */}
      <div className={cn(styles.sidebar, activeConversation && styles.sidebarHidden)}>
        <div className={styles.sidebarHeader}>
          <h1 className={styles.sidebarTitle}>Komunikasi Kita</h1>
          <div className={styles.inputWrapper}>
            <Search size={18} className="text-gray-400" />
            <input 
              type="text" 
              placeholder="Cari percakapan..." 
              className={styles.input}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className={styles.conversationList}>
          {conversations.length === 0 ? (
            <div className={styles.emptyState}>
              <div className={styles.emptyIcon}>
                <MessageSquare size={32} />
              </div>
              <p>Belum ada percakapan</p>
              <p className="text-xs">Mulai dialog dengan menekan tombol +</p>
            </div>
          ) : (
            conversations.map(conv => {
              const unreadCount = conv.unreadCount?.[currentUser?.uid || ''] || 0;
              const hasUnread = unreadCount > 0;
              
              return (
                <div 
                  key={conv.id} 
                  className={cn(
                    styles.conversationItem, 
                    activeConversation?.id === conv.id && styles.activeConversation,
                    hasUnread && styles.unreadConversation
                  )}
                  onClick={() => setActiveConversation(conv)}
                >
                  <div className={styles.avatar}>
                    {conv.id === 'group_general' ? <Users size={24} /> : 
                     conv.id === 'announcement_channel' ? <Megaphone size={24} /> :
                     getOtherParticipantName(conv).charAt(0).toUpperCase()}
                  </div>
                  <div className={styles.convInfo}>
                    <div className={styles.convHeader}>
                      <span className={styles.convName}>{getOtherParticipantName(conv)}</span>
                      <div className="flex items-center gap-1.5">
                        <span className={styles.convTime}>
                          {conv.lastTimestamp ? format(conv.lastTimestamp, 'HH:mm', { locale: id }) : ''}
                        </span>
                        {hasUnread && (
                          <span className={styles.unreadBadge}>{unreadCount}</span>
                        )}
                      </div>
                    </div>
                    <p className={styles.lastMsg}>{conv.lastMessage}</p>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className={styles.sidebarFooter}>
          <button className={styles.newChatBtn} onClick={() => setShowNewChatModal(true)}>
            <MessageSquarePlus size={18} />
            <span>Mulai Percakapan Baru</span>
          </button>
        </div>
      </div>

      {/* Main Chat Area */}
      <div className={cn(styles.chatArea, !activeConversation && styles.chatAreaHidden)}>
        {activeConversation ? (
          <>
            <div className={cn(
              styles.chatHeader,
              activeConversation.id === 'announcement_channel' && styles.announcementHeader
            )}>
              <button className={styles.backBtn} onClick={() => setActiveConversation(null)}>
                <ArrowLeft size={20} />
              </button>
              <div className={cn(
                styles.avatar,
                activeConversation.id === 'announcement_channel' && styles.announcementAvatar
              )} style={{ width: 40, height: 40, marginRight: '0.75rem' }}>
                {activeConversation.id === 'group_general' ? <Users size={20} /> : 
                 activeConversation.id === 'announcement_channel' ? <Megaphone size={20} /> :
                 getOtherParticipantName(activeConversation).charAt(0).toUpperCase()}
              </div>
              <div className="flex-1">
                <h3 className="font-bold text-gray-900 leading-tight">
                  {getOtherParticipantName(activeConversation)}
                </h3>
                {activeConversation.id === 'announcement_channel' ? (
                  <span className="text-[10px] text-amber-600 font-bold uppercase tracking-widest">Saluran Resmi</span>
                ) : activeConversation.id === 'group_general' ? (
                  <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-widest">Grup Semua Staf</span>
                ) : (
                  <span className="text-[10px] text-emerald-600 font-bold uppercase tracking-widest">Online</span>
                )}
              </div>
            </div>

            <div className={styles.messagesContainer}>
              {messages.map(msg => (
                activeConversation?.id === 'announcement_channel' ? (
                  // Announcement style: full-width card
                  <div key={msg.id} className={styles.announcementMsg}>
                    <div className={styles.announcementMsgHeader}>
                      <div className={styles.announcementMsgAvatar}>
                        <Megaphone size={14} />
                      </div>
                      <div>
                        <span className={styles.announcementMsgSender}>{msg.senderName}</span>
                        <span className={styles.announcementMsgTime}>
                          {msg.timestamp ? format(msg.timestamp, 'dd MMM · HH:mm', { locale: id }) : ''}
                        </span>
                      </div>
                    </div>
                    <p className={styles.announcementMsgText}>{msg.text}</p>
                  </div>
                ) : (
                  // Normal chat bubble
                  <div 
                    key={msg.id} 
                    className={cn(styles.messageBubble, msg.senderId === currentUser?.uid ? styles.sent : styles.received)}
                  >
                    {activeConversation?.id === 'group_general' && msg.senderId !== currentUser?.uid && (
                      <div className="text-[11px] font-bold text-emerald-700 mb-1 leading-tight">{msg.senderName}</div>
                    )}
                    <p>{msg.text}</p>
                    <div className={styles.msgTime}>
                      <span>{msg.timestamp ? format(msg.timestamp, 'HH:mm', { locale: id }) : ''}</span>
                      {msg.senderId === currentUser?.uid && (
                        <>
                          <button 
                            type="button"
                            onClick={() => handleDeleteMessage(msg.id)}
                            className="ml-1.5 opacity-40 hover:opacity-100 hover:text-red-300 transition-opacity"
                            title="Hapus pesan"
                          >
                            <Trash2 size={11} />
                          </button>
                          <span className="ml-1 inline-flex items-center">
                            {msg.read ? (
                              <CheckCheck size={14} className="text-blue-200" />
                            ) : (
                              <Check size={14} className="text-white/70" />
                            )}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                )
              ))}
              <div ref={messagesEndRef} />
            </div>

            {canSend ? (
              <form className={styles.inputArea} onSubmit={handleSendMessage}>
                <div className={styles.inputWrapper}>
                  <input 
                    className={styles.input}
                    placeholder={activeConversation.id === 'announcement_channel' ? 'Tulis pengumuman untuk semua staf...' : 'Ketik pesan...'}
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                  />
                  <button type="submit" className={styles.sendBtn} disabled={!inputText.trim()}>
                    <Send size={18} />
                  </button>
                </div>
              </form>
            ) : (
              <div className={styles.readOnlyBanner}>
                <Megaphone size={16} className="text-amber-500 flex-shrink-0" />
                <span>Saluran pengumuman ini hanya dapat ditulis oleh Kepala Sekolah dan Admin.</span>
              </div>
            )}
          </>
        ) : (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>
              <MessageSquare size={48} />
            </div>
            <h2 className="text-xl font-black text-gray-900 mb-2">Pilih Percakapan</h2>
            <p className="text-sm">Silakan pilih salah satu percakapan untuk mulai berkirim pesan.</p>
          </div>
        )}
      </div>

      {/* New Chat Modal */}
      {showNewChatModal && (
        <div className={styles.modal}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h3 className="font-black text-lg">Mulai Komunikasi</h3>
              <button onClick={() => setShowNewChatModal(false)}>
                <X size={24} className="text-gray-400" />
              </button>
            </div>
            <div className="p-4 border-bottom">
              <div className={styles.inputWrapper}>
                <Search size={18} className="text-gray-400" />
                <input 
                  type="text" 
                  placeholder={role === 'ortu' ? "Cari nama Guru atau Musyrif..." : "Cari nama staf..."}
                  className={styles.input}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  autoFocus
                />
              </div>
            </div>
            <div className={styles.staffList}>
              {loadingUsers ? (
                <div className="flex justify-center p-8">
                  <Loader2 className="animate-spin text-emerald-500" />
                </div>
              ) : filteredStaff.length === 0 ? (
                <div className="p-8 text-center text-gray-500">
                  Tidak ditemukan pengguna.
                </div>
              ) : (
                filteredStaff.map((user: any) => (
                  <div 
                    key={user.uid} 
                    className={styles.staffItem}
                    onClick={() => startNewChat(user)}
                  >
                    <div className={styles.avatar} style={{ width: 40, height: 40 }}>
                      {(user.displayName || user.nama || 'P').charAt(0).toUpperCase()}
                    </div>
                    <div className={styles.staffInfo}>
                      <span className={styles.staffName}>{user.displayName || user.nama}</span>
                      <span className={styles.staffRole}>{getStaffSubLabel(user)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
