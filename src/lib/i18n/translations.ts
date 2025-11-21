export type Language = 'en' | 'am' | 'om' | 'ti';

// Re-export language configs for convenience
export { languageConfigs, getDirection, isRTL, type LanguageConfig, type TextDirection } from './config';

export interface Translations {
  // Common
  common: {
    save: string;
    cancel: string;
    delete: string;
    edit: string;
    close: string;
    back: string;
    next: string;
    loading: string;
    error: string;
    success: string;
  };
  
  // Profile
  profile: {
    title: string;
    yourProfile: string;
    settings: string;
    account: string;
    preferences: string;
    language: string;
    selectLanguage: string;
    theme: string;
    themeDescription: string;
    password: string;
    passwordDescription: string;
    changePassword: string;
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
    passwordChanged: string;
    passwordError: string;
    passwordMismatch: string;
    passwordTooShort: string;
    region: string;
    role: string;
    verified: string;
    created: string;
    yes: string;
    no: string;
    currentPlan: string;
    planStatus: string;
    active: string;
    inactive: string;
    expired: string;
    none: string;
    upgradePlan: string;
    billing: string;
    logout: string;
    loggingOut: string;
  };
  
  // Languages
  languages: {
    en: string;
    am: string;
    om: string;
    ti: string;
  };
  
  // Sidebar
  sidebar: {
    newChat: string;
    searchChats: string;
    chats: string;
    noChats: string;
    noChatsMatch: string;
    messages: string;
    ago: string;
    justNow: string;
    logout: string;
    loggingOut: string;
  };
  
  // Chat
  chat: {
    sendMessage: string;
    sendMessagePlaceholder: string;
    pressEnterToSend: string;
    shiftEnterForNewline: string;
    reply: string;
    copy: string;
    copied: string;
    share: string;
    like: string;
    dislike: string;
    readAloud: string;
    stopReading: string;
    replyingTo: string;
      attachFile: string;
      removeFile: string;
      akiliIsThinking: string;
      startVoiceInput: string;
      stopVoiceInput: string;
      listening: string;
      voiceInputNotSupported: string;
      microphonePermissionDenied: string;
      microphoneUnavailable: string;
    };
}

export const translations: Record<Language, Translations> = {
  en: {
    common: {
      save: 'Save',
      cancel: 'Cancel',
      delete: 'Delete',
      edit: 'Edit',
      close: 'Close',
      back: 'Back',
      next: 'Next',
      loading: 'Loading...',
      error: 'Error',
      success: 'Success',
    },
    profile: {
      title: 'Profile',
      yourProfile: 'Your Profile',
      settings: 'Settings',
      account: 'Account',
      preferences: 'Preferences',
      language: 'Language',
      selectLanguage: 'Select Language',
      theme: 'Theme',
      themeDescription: 'Switch between light and dark mode',
      password: 'Password',
      passwordDescription: 'Change your account password',
      changePassword: 'Change Password',
      currentPassword: 'Current Password',
      newPassword: 'New Password',
      confirmPassword: 'Confirm New Password',
      passwordChanged: 'Password changed successfully!',
      passwordError: 'Failed to change password',
      passwordMismatch: 'New passwords do not match',
      passwordTooShort: 'New password must be at least 8 characters long',
      region: 'Region',
      role: 'Role',
      verified: 'Verified',
      created: 'Created',
      yes: 'Yes',
      no: 'No',
      currentPlan: 'Current Plan',
      planStatus: 'Plan Status',
      active: 'active',
      inactive: 'inactive',
      expired: 'expired',
      none: 'None',
      upgradePlan: 'Upgrade plan',
      billing: 'Billing',
      logout: 'Log out',
      loggingOut: 'Logging out...',
    },
    languages: {
      en: 'English',
      am: 'Amharic',
      om: 'Afaan Oromo',
      ti: 'Tigrigna',
    },
    sidebar: {
      newChat: 'New Chat',
      searchChats: 'Search chats...',
      chats: 'Chats',
      noChats: 'No chats yet',
      noChatsMatch: 'No chats match your search',
      messages: 'messages',
      ago: 'ago',
      justNow: 'Just now',
      logout: 'Logout',
      loggingOut: 'Logging out...',
    },
    chat: {
      sendMessage: 'Send message',
      sendMessagePlaceholder: 'Send a message...',
      pressEnterToSend: 'Press Enter to send, Shift+Enter for newline',
      shiftEnterForNewline: 'Shift+Enter for newline',
      reply: 'Reply',
      copy: 'Copy',
      copied: 'Copied!',
      share: 'Share',
      like: 'Like',
      dislike: 'Dislike',
      readAloud: 'Read aloud',
      stopReading: 'Stop reading',
      replyingTo: 'Replying to',
      attachFile: 'Attach file',
      removeFile: 'Remove file',
      akiliIsThinking: 'Akili is thinking...',
      startVoiceInput: 'Start voice input',
      stopVoiceInput: 'Stop voice input',
      listening: 'Listening...',
      voiceInputNotSupported: 'Voice input is not supported in your browser',
      microphonePermissionDenied: 'Microphone permission denied',
      microphoneUnavailable: 'Microphone is unavailable. Please check if it\'s connected and not being used by another app.',
    },
  },
  am: {
    common: {
      save: 'አስቀምጥ',
      cancel: 'ተወው',
      delete: 'ሰርዝ',
      edit: 'አርም',
      close: 'ዝጋ',
      back: 'ተመለስ',
      next: 'ቀጣይ',
      loading: 'በመጫን ላይ...',
      error: 'ስህተት',
      success: 'ተሳክቷል',
    },
    profile: {
      title: 'መገለጫ',
      yourProfile: 'የእርስዎ መገለጫ',
      settings: 'ቅንብሮች',
      account: 'መለያ',
      preferences: 'ምርጫዎች',
      language: 'ቋንቋ',
      selectLanguage: 'ቋንቋ ይምረጡ',
      theme: 'ገጽታ',
      themeDescription: 'ብርሃን እና ጨለማ ሁነታ መካከል ይቀይሩ',
      password: 'የይለፍ ቃል',
      passwordDescription: 'የመለያዎ የይለፍ ቃል ይቀይሩ',
      changePassword: 'የይለፍ ቃል ይቀይሩ',
      currentPassword: 'የአሁኑ የይለፍ ቃል',
      newPassword: 'አዲስ የይለፍ ቃል',
      confirmPassword: 'አዲስ የይለፍ ቃል ያረጋግጡ',
      passwordChanged: 'የይለፍ ቃል በተሳካ ሁኔታ ተቀይሯል!',
      passwordError: 'የይለፍ ቃል ለመቀየር አልተሳካም',
      passwordMismatch: 'አዲስ የይለፍ ቃሎች አይዛመዱም',
      passwordTooShort: 'አዲስ የይለፍ ቃል ቢያንስ 8 ቁምፊዎች መሆን አለበት',
      region: 'ክልል',
      role: 'ሚና',
      verified: 'የተረጋገጠ',
      created: 'የተፈጠረ',
      yes: 'አዎ',
      no: 'አይ',
      currentPlan: 'የአሁኑ እቅድ',
      planStatus: 'የእቅድ ሁኔታ',
      active: 'ንቁ',
      inactive: 'ንቁ አይደለም',
      expired: 'ጊዜው አልቋል',
      none: 'ምንም',
      upgradePlan: 'እቅድ አሻሽል',
      billing: 'ክፍያ',
      logout: 'ውጣ',
      loggingOut: 'በመውጣት ላይ...',
    },
    languages: {
      en: 'እንግሊዘኛ',
      am: 'አማርኛ',
      om: 'ኦሮምኛ',
      ti: 'ትግርኛ',
    },
    sidebar: {
      newChat: 'አዲስ ውይይት',
      searchChats: 'ውይይቶችን ፈልግ...',
      chats: 'ውይይቶች',
      noChats: 'እስካሁን ውይይት የለም',
      noChatsMatch: 'ውይይት አልተገኘም',
      messages: 'መልዕክቶች',
      ago: 'በፊት',
      justNow: 'አሁን',
      logout: 'ውጣ',
      loggingOut: 'በመውጣት ላይ...',
    },
    chat: {
      sendMessage: 'መልዕክት ላክ',
      sendMessagePlaceholder: 'መልዕክት ይጻፉ...',
      pressEnterToSend: 'ለመላክ Enter ይጫኑ፣ ለአዲስ መስመር Shift+Enter',
      shiftEnterForNewline: 'ለአዲስ መስመር Shift+Enter',
      reply: 'መልስ',
      copy: 'ቅዳ',
      copied: 'ተቅድቷል!',
      share: 'አጋራ',
      like: 'ወደዱ',
      dislike: 'አልወደዱ',
      readAloud: 'በድምፅ አንብብ',
      stopReading: 'አቁም',
      replyingTo: 'መልስ ለ',
      attachFile: 'ፋይል አያይዝ',
      removeFile: 'ፋይል አስወግድ',
      akiliIsThinking: 'አኪሊ እያሰበ ነው...',
      startVoiceInput: 'ድምፅ ግብዣ ጀምር',
      stopVoiceInput: 'ድምፅ ግብዣ አቁም',
      listening: 'በመስማት ላይ...',
      voiceInputNotSupported: 'ድምፅ ግብዣ በአሳሽዎ አይደገፍም',
      microphonePermissionDenied: 'የማይክሮፎን ፍቃድ ተከልክሏል',
      microphoneUnavailable: 'ማይክሮፎን አይገኝም። እባክዎ ተገናኝቷል እና በሌላ መተግበሪያ እየተጠቀመ እንዳልሆነ ያረጋግጡ።',
    },
  },
  om: {
    common: {
      save: 'Bilchiisi',
      cancel: 'Dhiisi',
      delete: 'Haqiisi',
      edit: 'Gulaali',
      close: 'Cufi',
      back: 'Duubatti deebi',
      next: 'Kan itti aanu',
      loading: 'Bakka buufatamaa jira...',
      error: 'Dogoggora',
      success: 'Milkaa\'e',
    },
    profile: {
      title: 'Seenaa',
      yourProfile: 'Seenaa Keessan',
      settings: 'Gulaalota',
      account: 'Herrega',
      preferences: 'Filannoo',
      language: 'Afaan',
      selectLanguage: 'Afaan Filadhu',
      theme: 'Mallattoo',
      themeDescription: 'Garaa ifaafi gubbaa gidduu jijjiiri',
      password: 'Jecha Iccitii',
      passwordDescription: 'Jecha iccitii herregaa keessan jijjiirsi',
      changePassword: 'Jecha Iccitii Jijjiirsi',
      currentPassword: 'Jecha Iccitii Ammaa Jiru',
      newPassword: 'Jecha Iccitii Haaraa',
      confirmPassword: 'Jecha Iccitii Haaraa Mirkaneessi',
      passwordChanged: 'Jecha iccitii milkaa\'een jijjiirrame!',
      passwordError: 'Jecha iccitii jijjiiruuf hin milkaa\'ine',
      passwordMismatch: 'Jecha iccitii haaraa wal hin qabne',
      passwordTooShort: 'Jecha iccitii haaraa yoo xinnaatee hanga 8 qaamolee ta\'uu qaba',
      region: 'Naannoo',
      role: 'Iccitiin',
      verified: 'Mirkaneffame',
      created: 'Uumame',
      yes: 'Eeyyee',
      no: 'Lakki',
      currentPlan: 'Kaardii Ammaa Jiru',
      planStatus: 'Haala Kaardii',
      active: 'Hojii jira',
      inactive: 'Hojii hin jiru',
      expired: 'Yeroo isaa darbee',
      none: 'Homaa',
      upgradePlan: 'Kaardii fooyya\'i',
      billing: 'Kaffaltii',
      logout: 'Ba\'i',
      loggingOut: 'Ba\'aa jira...',
    },
    languages: {
      en: 'Ingliffa',
      am: 'Afaan Amaaraa',
      om: 'Afaan Oromoo',
      ti: 'Afaan Tigree',
    },
    sidebar: {
      newChat: 'Haasawa Haaraa',
      searchChats: 'Haasawota barbaadi...',
      chats: 'Haasawota',
      noChats: 'Haasawa hin jiru',
      noChatsMatch: 'Haasawa hin argamne',
      messages: 'ergamtoonni',
      ago: 'duraan',
      justNow: 'Ammaan',
      logout: 'Ba\'i',
      loggingOut: 'Ba\'aa jira...',
    },
    chat: {
      sendMessage: 'Ergamtoo ergi',
      sendMessagePlaceholder: 'Ergamtoo barreessi...',
      pressEnterToSend: 'Erguuf Enter cuqi, karaa haaraa irratti Shift+Enter',
      shiftEnterForNewline: 'Karaa haaraa irratti Shift+Enter',
      reply: 'Deebii',
      copy: 'Hordofi',
      copied: 'Hordofame!',
      share: 'Qoodsiisi',
      like: 'Jaalladhu',
      dislike: 'Hin jaallattu',
      readAloud: 'Sagaleen dubbisi',
      stopReading: 'Dubbisuu dhaabi',
      replyingTo: 'Deebii kennu',
      attachFile: 'Faayilii hordofi',
      removeFile: 'Faayilii ba\'i',
      akiliIsThinking: 'Akili yaada jira...',
      startVoiceInput: 'Sagalee jalqabsi',
      stopVoiceInput: 'Sagalee dhaabi',
      listening: 'Dhagahaa jira...',
      voiceInputNotSupported: 'Sagalee sagantaa keessan keessatti hin deeggaramu',
      microphonePermissionDenied: 'Hayyama maayikirofoonii dhiifame',
      microphoneUnavailable: 'Maayikirofoonni hin argamne. Appliikeeshinii biraa keessatti hin fayyadamne ta\'uu isaa mirkaneessi.',
    },
  },
  ti: {
    common: {
      save: 'ዓቅብ',
      cancel: 'ኣብርህ',
      delete: 'ሰርዝ',
      edit: 'ሰበር',
      close: 'ዕጸዋ',
      back: 'ተመለስ',
      next: 'ዝቐጸለ',
      loading: 'እናተጻወተ...',
      error: 'ጌጋ',
      success: 'ተዓወተ',
    },
    profile: {
      title: 'መግለጺ',
      yourProfile: 'መግለጺኻ',
      settings: 'ቅንጅት',
      account: 'ኣካውንት',
      preferences: 'ምርጫ',
      language: 'ቋንቋ',
      selectLanguage: 'ቋንቋ ምረጽ',
      theme: 'ገጽ',
      themeDescription: 'ኣብ መንጎ ብርሃንን ጸሊምን ምውሳድ',
      password: 'መሕለፊ ቃል',
      passwordDescription: 'መሕለፊ ቃል ኣካውንትኻ ምቕያር',
      changePassword: 'መሕለፊ ቃል ምቕያር',
      currentPassword: 'ኣብዚ እዋን ዘሎ መሕለፊ ቃል',
      newPassword: 'ሓድሽ መሕለፊ ቃል',
      confirmPassword: 'ሓድሽ መሕለፊ ቃል ኣረጋግጽ',
      passwordChanged: 'መሕለፊ ቃል ብዓወት ተቐዪሩ!',
      passwordError: 'መሕለፊ ቃል ክቕየር ኣይከኣለን',
      passwordMismatch: 'ሓድሽ መሕለፊ ቃላት ኣይሰማምዑን',
      passwordTooShort: 'ሓድሽ መሕለፊ ቃል እንተዘይኮነ እምብዛሕ 8 ፊደላት ክኸውን ኣለዎ',
      region: 'ክልል',
      role: 'ሚና',
      verified: 'እሙን ተደሪኡ',
      created: 'ተፈጢሩ',
      yes: 'እወ',
      no: 'ኣይፋል',
      currentPlan: 'ኣብዚ እዋን ዘሎ ውጥን',
      planStatus: 'ውጥን ኩነታት',
      active: 'ንጡፍ',
      inactive: 'ንጡፍ ኣይኮነን',
      expired: 'እዋኑ ኣልጊዱ',
      none: 'ኣይትረኽብን',
      upgradePlan: 'ውጥን ምልሓስ',
      billing: 'ክፍሊት',
      logout: 'ውጻእ',
      loggingOut: 'ወጻኢ እዩ...',
    },
    languages: {
      en: 'እንግሊዘኛ',
      am: 'ኣማርኛ',
      om: 'ኦሮምኛ',
      ti: 'ትግርኛ',
    },
    sidebar: {
      newChat: 'ሓድሽ ዘተ',
      searchChats: 'ዘተታት ድለ...',
      chats: 'ዘተታት',
      noChats: 'ዘተታት ኣይተረኽበን',
      noChatsMatch: 'ዘተ ኣይተረኽበን',
      messages: 'መልእኽቲ',
      ago: 'ቅድሚ',
      justNow: 'ሕጂ',
      logout: 'ውጻእ',
      loggingOut: 'ወጻኢ እዩ...',
    },
    chat: {
      sendMessage: 'መልእኽቲ ሰዲድ',
      sendMessagePlaceholder: 'መልእኽቲ ጽሓፍ...',
      pressEnterToSend: 'ምስዳድ Enter ጸዓዕ፣ ሓድሽ መስመር ንምግባር Shift+Enter',
      shiftEnterForNewline: 'ሓድሽ መስመር ንምግባር Shift+Enter',
      reply: 'መልሲ',
      copy: 'ቅዳሕ',
      copied: 'ተቅዲሑ!',
      share: 'ኣካፍል',
      like: 'ደሊ',
      dislike: 'ኣይደሊን',
      readAloud: 'ብድምጺ ኣንብብ',
      stopReading: 'ኣቁም',
      replyingTo: 'መልሲ ን',
      attachFile: 'ፋይል ምውሓድ',
      removeFile: 'ፋይል ኣልግስ',
      akiliIsThinking: 'ኣኪሊ ይሓስብ ኣሎ...',
      startVoiceInput: 'ድምጺ ኣጅምር',
      stopVoiceInput: 'ድምጺ ኣቁም',
      listening: 'ድምጺ ይሰምዕ ኣሎ...',
      voiceInputNotSupported: 'ድምጺ ኣብ አሳሽኻ ኣይደገፈን',
      microphonePermissionDenied: 'ፍቓድ ማይክሮፎን ተኸልኺሉ',
      microphoneUnavailable: 'ማይክሮፎን ኣይተረኽበን። ተራኺቡ እና ብካልእ መተግበሪያ ከይተጠቀመ እንተ ዘሎ ርአ።',
    },
  },
};

