// Percakapan staf disimpan di Cloudflare D1 (tabel app_documents lewat /api/docs):
// koleksi `staff_conversations` untuk metadata + koleksi `staff_chats` untuk pesan.
// `staff_conversations` sudah berisi data lama hasil migrasi, jadi semua tulis di sini
// menyambung dokumen yang ada (id dokumen = conversationId).
import { ref, push, set, get, onValue, serverTimestamp, query, limitToLast, update, increment, remove } from '@/services/d1/rtdbShim';

export interface Message {
  id: string;
  senderId: string;
  senderName: string;
  text: string;
  timestamp: number;
  read?: boolean;
}

export interface Conversation {
  id: string;
  participants: { [uid: string]: boolean };
  participantNames: { [uid: string]: string };
  lastMessage: string;
  lastTimestamp: number;
  unreadCount?: { [uid: string]: number };
}

export const sendMessage = async (conversationId: string, senderId: string, senderName: string, text: string) => {
  const messagesRef = ref(null, `staff_chats/${conversationId}/messages`);
  const newMessageRef = push(messagesRef);
  
  const messageData = {
    senderId,
    senderName,
    text,
    timestamp: serverTimestamp(),
    read: false,
  };

  await set(newMessageRef, messageData);

  // Update conversation metadata
  const conversationRef = ref(null, `staff_conversations/${conversationId}`);
  const updates: any = {
    lastMessage: text,
    lastTimestamp: serverTimestamp(),
  };

  await update(conversationRef, updates);

  // If it's a private chat, increment unread count for the other participant
  // Peta D1: unreadCount satu percakapan disimpan sebagai dokumen
  // `staff_conversations/{conversationId}/unreadCount` ({ uid: jumlah })
  // supaya increment(1) dihitung dari nilai terkini dokumen tersebut.
  if (conversationId !== 'group_general' && conversationId !== 'announcement_channel') {
    const uids = conversationId.split('_');
    const recipientId = uids.find(id => id !== senderId);
    if (recipientId) {
      await update(ref(null, `staff_conversations/${conversationId}/unreadCount`), {
        [recipientId]: increment(1),
      });
    }
  }
};

export const subscribeToMessages = (conversationId: string, callback: (messages: Message[]) => void) => {
  const messagesRef = query(ref(null, `staff_chats/${conversationId}/messages`), limitToLast(50));
  
  const unsubscribe = onValue(messagesRef, (snapshot) => {
    if (snapshot.exists()) {
      const data = snapshot.val();
      // `id` diambil dari kunci node (bukan kolom id dokumen D1) agar tetap
      // berupa kunci pesan tunggal yang dipakai markMessageAsRead/deleteMessage.
      const messages = Object.keys(data).map(key => ({
        ...data[key],
        id: key
      })) as Message[];
      callback(messages.sort((a, b) => a.timestamp - b.timestamp));
    } else {
      callback([]);
    }
  });

  return unsubscribe;
};

export const subscribeToConversations = (uid: string, callback: (conversations: Conversation[]) => void) => {
  const conversationsRef = ref(null, 'staff_conversations');
  
  const unsubscribe = onValue(conversationsRef, (snapshot) => {
    let allConversations: Conversation[] = [];
    if (snapshot.exists()) {
      const data = snapshot.val();
      allConversations = Object.keys(data).map(key => ({ ...data[key], id: key }));
    }
    
    // Filter personal conversations and include special groups
    const userConversations = allConversations.filter(
      conv => (conv.participants && conv.participants[uid]) || 
              conv.id === 'group_general' || 
              conv.id === 'announcement_channel'
    );

    // Ensure special groups exist in the UI even if empty
    if (!userConversations.find(c => c.id === 'group_general')) {
      userConversations.push({
        id: 'group_general',
        participants: {},
        participantNames: {},
        lastMessage: 'Mulai berdiskusi di grup staf...',
        lastTimestamp: 0,
      });
    }
    
    if (!userConversations.find(c => c.id === 'announcement_channel')) {
      userConversations.push({
        id: 'announcement_channel',
        participants: {},
        participantNames: {},
        lastMessage: 'Belum ada pengumuman.',
        lastTimestamp: 0,
      });
    }

    callback(userConversations.sort((a, b) => {
      // Pin to top: Announcement first, then Group General
      if (a.id === 'announcement_channel') return -1;
      if (b.id === 'announcement_channel') return 1;
      if (a.id === 'group_general') return -1;
      if (b.id === 'group_general') return 1;
      
      return (b.lastTimestamp || 0) - (a.lastTimestamp || 0);
    }));
  });

  return unsubscribe;
};

export const getOrCreateConversation = async (participant1: {uid: string, name: string}, participant2: {uid: string, name: string}) => {
  const conversationId = [participant1.uid, participant2.uid].sort().join('_');
  const conversationRef = ref(null, `staff_conversations/${conversationId}`);
  
  // Check if conversation already exists before creating
  const snapshot = await get(conversationRef);
  if (!snapshot.exists()) {
    // Only create if it doesn't exist yet
    await set(conversationRef, {
      id: conversationId,
      participants: {
        [participant1.uid]: true,
        [participant2.uid]: true,
      },
      participantNames: {
        [participant1.uid]: participant1.name,
        [participant2.uid]: participant2.name,
      },
      lastMessage: 'Memulai percakapan...',
      lastTimestamp: serverTimestamp(),
    });
  }

  return conversationId;
};

export const markMessageAsRead = async (conversationId: string, messageId: string) => {
  const messageRef = ref(null, `staff_chats/${conversationId}/messages/${messageId}`);
  await update(messageRef, { read: true });
};

export const clearUnreadCount = async (conversationId: string, userId: string) => {
  // Dokumen D1: `staff_conversations/{conversationId}/unreadCount` → { [userId]: 0 }
  await update(ref(null, `staff_conversations/${conversationId}/unreadCount`), { [userId]: 0 });
};

export const deleteMessage = async (conversationId: string, messageId: string) => {
  const messageRef = ref(null, `staff_chats/${conversationId}/messages/${messageId}`);
  await remove(messageRef);

  // Update conversation last message metadata
  const messagesRef = query(ref(null, `staff_chats/${conversationId}/messages`), limitToLast(1));
  const snapshot = await get(messagesRef);
  const conversationRef = ref(null, `staff_conversations/${conversationId}`);
  
  if (snapshot.exists()) {
    const data = snapshot.val();
    const lastKey = Object.keys(data)[0];
    const lastMsg = data[lastKey];
    await update(conversationRef, {
      lastMessage: lastMsg.text,
      lastTimestamp: lastMsg.timestamp,
    });
  } else {
    await update(conversationRef, {
      lastMessage: 'Percakapan kosong',
      lastTimestamp: 0,
    });
  }
};
