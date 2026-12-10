import React, { createContext, useContext, useState } from 'react';

const TRANSLATIONS = {
  en: {
    brand: 'FindIt AI',
    heroTitle: 'Lost Something? Let AI Find It.',
    heroSubtitle:
      'An intelligent Lost & Found ecosystem that connects lost belongings with their rightful owners using AI-powered image recognition, smart matching, and autonomous multi-agent collaboration.',
    reportLost: 'Report Lost Item',
    reportFound: 'I Found Something',
    dashboard: 'Dashboard',
    lostItems: 'Lost Items',
    foundItems: 'Found Items',
    smartMatches: 'Smart Matches',
    myReports: 'My Reports',
    notifications: 'Notifications',
    profile: 'Profile',
    adminPanel: 'Admin Console',
    superAdmin: 'Super Admin',
    myLostReports: 'My Lost Reports',
    myFoundReports: 'My Found Reports',
    potentialMatches: 'Potential Matches',
    recoveredItems: 'Successfully Recovered Items',
    aiPotentialMatches: 'AI-Powered Potential Matches',
    viewMatch: 'View Match',
    verifyOwnership: 'Verify Ownership',
    smartSearchPlaceholder: 'Try: "Find my blue water bottle that I lost near the computer lab yesterday"',
  },
  hi: {
    brand: 'FindIt AI',
    heroTitle: 'कुछ खो गया है? AI को उसे खोजने दें।',
    heroSubtitle:
      'एक बुद्धिमान लॉस्ट एंड फाउंड प्लेटफ़ॉर्म जो AI इमेज रिकग्निशन, स्मार्ट मैचिंग और मल्टी-एजेंट सहयोग से खोई हुई वस्तुओं को उनके सही मालिकों से जोड़ता है।',
    reportLost: 'खोई वस्तु रिपोर्ट करें',
    reportFound: 'मुझे कुछ मिला है',
    dashboard: 'डैशबोर्ड',
    lostItems: 'खोई वस्तुएं',
    foundItems: 'मिली वस्तुएं',
    smartMatches: 'स्मार्ट मैच',
    myReports: 'मेरी रिपोर्ट्स',
    notifications: 'सूचनाएं',
    profile: 'प्रोफ़ाइल',
    adminPanel: 'एडमिन पैनल',
    superAdmin: 'सुपर एडमिन',
    myLostReports: 'मेरी खोई रिपोर्ट्स',
    myFoundReports: 'मेरी मिली रिपोर्ट्स',
    potentialMatches: 'संभावित मैच',
    recoveredItems: 'सफलतापूर्वक प्राप्त वस्तुएं',
    aiPotentialMatches: 'AI-संचालित संभावित मैच',
    viewMatch: 'मैच देखें',
    verifyOwnership: 'स्वामित्व सत्यापित करें',
    smartSearchPlaceholder: 'खोजें: "कंप्यूटर लैब के पास कल खोई मेरी नीली पानी की बोतल खोजें"',
  },
  te: {
    brand: 'FindIt AI',
    heroTitle: 'ఏదైనా పోగొట్టుకున్నారా? AI దాన్ని కనుగొంటుంది.',
    heroSubtitle:
      'AI ఇమేజ్ రికగ్నిషన్, స్మార్ట్ మ్యాచింగ్ మరియు మల్టీ-ఏజెంట్ సహకారంతో పోగొట్టుకున్న వస్తువులను వాటి నిజమైన యజమానులతో కలిపే స్మార్ట్ లాస్ట్ & ఫౌండ్ ప్లాట్‌ఫారమ్.',
    reportLost: 'పోగొట్టుకున్న వస్తువు నివేదించండి',
    reportFound: 'నాకు ఒక వస్తువు దొరికింది',
    dashboard: 'డ్యాష్‌బోర్డ్',
    lostItems: 'పోయిన వస్తువులు',
    foundItems: 'దొరికిన వస్తువులు',
    smartMatches: 'స్మార్ట్ మ్యాచ్‌లు',
    myReports: 'నా నివేదికలు',
    notifications: 'నోటిఫికేషన్లు',
    profile: 'ప్రొఫైల్',
    adminPanel: 'అడ్మిన్ కన్సోల్',
    superAdmin: 'సూపర్ అడ్మిన్',
    myLostReports: 'నా పోయిన నివేదికలు',
    myFoundReports: 'నా దొరికిన నివేదికలు',
    potentialMatches: 'సంభావ్య మ్యాచ్‌లు',
    recoveredItems: 'తిరిగి పొందిన వస్తువులు',
    aiPotentialMatches: 'AI-ఆధారిత సంభావ్య మ్యాచ్‌లు',
    viewMatch: 'మ్యాచ్ చూడండి',
    verifyOwnership: 'యాజమాన్యాన్ని నిర్ధారించండి',
    smartSearchPlaceholder: 'వెతకండి: "నిన్న కంప్యూటర్ ల్యాబ్ దగ్గర పోయిన నా నీలిరంగు వాటర్ బాటిల్ కనుగొనండి"',
  },
};

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => localStorage.getItem('findit_lang') || 'en');

  const changeLanguage = (next) => {
    setLang(next);
    localStorage.setItem('findit_lang', next);
  };

  const t = (key) => TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key;

  return (
    <LanguageContext.Provider value={{ lang, changeLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLang() {
  return useContext(LanguageContext);
}

