
import React, { useState, useEffect, useRef } from 'react';
import { UserData, AppState, PROGRAMS, FAQItem, DEFAULT_FAQS, SocialIntegration } from './types';
import { generateDigitalIDImage } from './services/geminiService';
import { supabase, TABLES, db } from './services/supabaseClient';
import Button from './components/ui/Button';
import DigitalID from './components/DigitalID';
import SupportPortal from './components/SupportPortal';
import FAQSection from './components/FAQSection';
import html2canvas from 'html2canvas';

const App: React.FC = () => {
  const [appState, setAppState] = useState<AppState>(AppState.WELCOME);
  const [userData, setUserData] = useState<UserData | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isLoadingProfile, setIsLoadingProfile] = useState(false);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [faqs, setFaqs] = useState<FAQItem[]>([]);
  const [editingFaq, setEditingFaq] = useState<FAQItem | null>(null);
  const [isLoadingFaqs, setIsLoadingFaqs] = useState(true);

  const [integrations, setIntegrations] = useState<SocialIntegration[]>([
    { platform: 'whatsapp', status: 'connected', phoneNumberId: '1029384756', apiKey: 'EAAG...' },
    { platform: 'facebook', status: 'disconnected' },
    { platform: 'instagram', status: 'disconnected' }
  ]);

  const [history, setHistory] = useState<AppState[]>([AppState.WELCOME]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const isInternalNav = useRef(false);
  
  const cardRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const HERO_IMAGE_URL = "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&q=80&w=1200";

  // Startup: Load profile from local storage and sync with backend
  useEffect(() => {
    const initApp = async () => {
      const storedEmail = localStorage.getItem('smit_registered_email');
      
      // Load FAQs
      setIsLoadingFaqs(true);
      try {
        const fetchedFaqs = await db.fetchFaqs();
        setFaqs(fetchedFaqs.length > 0 ? fetchedFaqs : DEFAULT_FAQS);
      } catch (err) {
        setFaqs(DEFAULT_FAQS);
      } finally {
        setIsLoadingFaqs(false);
      }

      // Load Profile
      if (storedEmail) {
        setIsLoadingProfile(true);
        try {
          const user = await db.getUserByEmail(storedEmail);
          if (user) {
            // Mapping DB fields to UserData interface
            setUserData({
              name: user.name,
              email: user.email,
              cnic: user.cnic,
              phone: user.phone,
              address: user.address,
              program: user.program,
              idNumber: user.id_number,
              idImage: user.id_image,
              registrationDate: user.registration_date,
              isAdmin: user.is_admin
            });
          }
        } catch (err) {
          console.error("Failed to load persistent profile:", err);
        } finally {
          setIsLoadingProfile(false);
        }
      }
    };

    initApp();
  }, []);

  useEffect(() => {
    if (isInternalNav.current) {
      isInternalNav.current = false;
      return;
    }

    if (history[historyIndex] !== appState) {
      const newHistory = history.slice(0, historyIndex + 1);
      setHistory([...newHistory, appState]);
      setHistoryIndex(newHistory.length);
    }
  }, [appState]);

  const goBack = () => {
    if (historyIndex > 0) {
      isInternalNav.current = true;
      const prevIndex = historyIndex - 1;
      setHistoryIndex(prevIndex);
      setAppState(history[prevIndex]);
    }
  };

  const goForward = () => {
    if (historyIndex < history.length - 1) {
      isInternalNav.current = true;
      const nextIndex = historyIndex + 1;
      setHistoryIndex(nextIndex);
      setAppState(history[nextIndex]);
    }
  };

  const handleRegistration = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsGenerating(true);
    const formData = new FormData(e.currentTarget);
    
    const name = formData.get('name') as string;
    const program = formData.get('program') as string;
    const email = formData.get('email') as string;

    try {
      const idImage = uploadedImage || await generateDigitalIDImage(name, program) || undefined;

      const newUser: UserData = {
        name,
        email,
        cnic: formData.get('cnic') as string,
        phone: formData.get('phone') as string,
        address: formData.get('address') as string,
        program,
        idNumber: `SMIT-${Math.floor(100000 + Math.random() * 900000)}`,
        registrationDate: new Date().toLocaleDateString(),
        idImage,
        isAdmin: name.toLowerCase().includes('admin')
      };

      // PERSIST TO BACKEND
      await db.saveRegistration(newUser);
      localStorage.setItem('smit_registered_email', email);

      setUserData(newUser);
      setAppState(AppState.DASHBOARD);
    } catch (err: any) {
      alert(err.message || "Registration failed. Please try a different email or CNIC.");
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadID = async () => {
    if (!cardRef.current) return;
    setIsDownloading(true);
    try {
      const canvas = await html2canvas(cardRef.current, { scale: 3, useCORS: true });
      const link = document.createElement('a');
      link.download = `${userData?.name}_SMIT_ID.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error("Download failed:", err);
    } finally {
      setIsDownloading(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setUploadedImage(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  const toggleIntegration = (platform: string) => {
    setIntegrations(prev => prev.map(item => 
      item.platform === platform 
        ? { ...item, status: item.status === 'connected' ? 'disconnected' : 'connected' } 
        : item
    ));
  };

  const saveFaq = async (faq: FAQItem) => {
    try {
      if (faq.id) {
        const { error } = await supabase.from(TABLES.FAQS).update({
          question: faq.question,
          answer: faq.answer
        }).eq('id', faq.id);
        if (error) throw error;
        setFaqs(faqs.map(f => f.id === faq.id ? faq : f));
      } else {
        const { data, error } = await supabase.from(TABLES.FAQS).insert({
          question: faq.question,
          answer: faq.answer
        }).select();
        if (error) throw error;
        if (data) setFaqs([...faqs, data[0]]);
      }
      setEditingFaq(null);
    } catch (err) {
      console.error("Save FAQ Error:", err);
      alert("Backend sync failed. Changes may not be permanent.");
    }
  };

  const deleteFaq = async (id: string) => {
    try {
      const { error } = await supabase.from(TABLES.FAQS).delete().eq('id', id);
      if (error) throw error;
      setFaqs(faqs.filter(f => f.id !== id));
    } catch (err) {
      console.error("Delete FAQ Error:", err);
      alert("Failed to delete from backend.");
    }
  };

  if (isLoadingProfile) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#fafaff]">
        <div className="w-20 h-20 border-4 border-indigo-100 border-t-indigo-600 rounded-full animate-spin mb-6"></div>
        <p className="font-display font-bold text-slate-800 animate-pulse uppercase tracking-[0.2em] text-xs">Synchronizing Profile...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen selection:bg-indigo-100 selection:text-indigo-900">
      <nav className="bg-white/70 backdrop-blur-xl border-b border-slate-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-8">
            <div className="flex items-center gap-3 cursor-pointer group" onClick={() => setAppState(AppState.WELCOME)}>
              <div className="w-10 h-10 gradient-brand rounded-2xl flex items-center justify-center text-white font-bold transition-all duration-500 group-hover:rotate-12 group-hover:scale-110 shadow-lg shadow-indigo-500/20">S</div>
              <span className="font-display font-bold text-xl tracking-tight text-slate-900">SAYLANI <span className="text-indigo-600 text-[24px]">TECH</span></span>
            </div>

            <div className="flex items-center gap-3 border-l border-slate-100 pl-8">
              <button 
                onClick={goBack} 
                disabled={historyIndex === 0}
                className="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-100 text-slate-500 hover:text-indigo-600 hover:border-indigo-100 hover:bg-indigo-50/50 disabled:opacity-30 disabled:hover:bg-transparent transition-all group"
              >
                <svg className="w-4 h-4 transition-transform group-hover:-translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M15 19l-7-7 7-7" /></svg>
                <span className="text-xs font-bold uppercase tracking-widest hidden sm:inline">Prev</span>
              </button>
              <button 
                onClick={goForward} 
                disabled={historyIndex >= history.length - 1}
                className="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-100 text-slate-500 hover:text-indigo-600 hover:border-indigo-100 hover:bg-indigo-50/50 disabled:opacity-30 disabled:hover:bg-transparent transition-all group"
              >
                <span className="text-xs font-bold uppercase tracking-widest hidden sm:inline">Next</span>
                <svg className="w-4 h-4 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" /></svg>
              </button>
            </div>
          </div>

          <div className="flex gap-3">
            <Button variant="ghost" onClick={() => setAppState(AppState.SUPPORT)}>Help Center</Button>
            {userData?.isAdmin && (
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setAppState(AppState.INTEGRATIONS)}>Meta Ops</Button>
                <Button variant="outline" onClick={() => setAppState(AppState.FAQ_MANAGE)}>Admin FAQs</Button>
              </div>
            )}
            {userData && (
              <Button variant="secondary" onClick={() => setAppState(AppState.DASHBOARD)}>My Digital ID</Button>
            )}
            {!userData && appState !== AppState.REGISTRATION && (
              <Button variant="secondary" onClick={() => setAppState(AppState.REGISTRATION)}>Apply Now</Button>
            )}
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-16 lg:py-24">
        {appState === AppState.WELCOME && (
          <div className="grid lg:grid-cols-2 gap-20 items-center">
            <div className="space-y-10 animate-slide-up">
              <div className="space-y-6">
                <span className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-indigo-50 text-indigo-700 font-bold text-[10px] uppercase tracking-[0.2em] border border-indigo-100">
                  <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse"></span>
                  Official Registration Portal
                </span>
                <h1 className="text-6xl lg:text-7xl font-display font-bold text-slate-900 leading-[0.95] tracking-tight">
                  Modernize Your <br/><span className="gradient-text">Future Today.</span>
                </h1>
                <p className="text-lg text-slate-600 leading-relaxed max-w-lg font-medium">
                  Saylani Welfare Trust empowers you with world-class technical education. Your data is now securely stored in our cloud-backed enterprise portal.
                </p>
              </div>
              <div className="flex flex-wrap gap-5 pt-4">
                <Button className="h-16 px-10 text-base" variant="secondary" onClick={() => setAppState(AppState.REGISTRATION)}>Apply for Admission</Button>
                <Button variant="outline" className="h-16 px-10 text-base" onClick={() => setAppState(AppState.SUPPORT)}>AI Career Help</Button>
              </div>
            </div>
            <div className="relative animate-slide-up [animation-delay:0.2s]">
              <div className="absolute -inset-10 bg-indigo-500/10 blur-[100px] rounded-full"></div>
              <div className="relative rounded-[60px] p-2 bg-white border border-slate-100 shadow-2xl overflow-hidden group">
                <img src={HERO_IMAGE_URL} alt="Tech Education" className="w-full h-[600px] object-cover rounded-[52px] group-hover:scale-105 transition-transform duration-1000" />
                <div className="absolute inset-0 bg-gradient-to-t from-indigo-900/60 to-transparent flex flex-col justify-end p-12">
                   <div className="glass-panel p-6 rounded-[32px] text-white">
                      <p className="text-xs font-bold uppercase tracking-widest opacity-80 mb-2">Backend Enabled</p>
                      <h4 className="text-2xl font-display font-bold">Cloud Persistence Active</h4>
                      <p className="text-sm opacity-90 mt-2">Your Digital ID is now saved permanently across sessions.</p>
                   </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {appState === AppState.REGISTRATION && (
          <div className="max-w-2xl mx-auto animate-slide-up">
            <div className="bg-white rounded-[48px] shadow-2xl border border-slate-100 p-10 lg:p-16 relative overflow-hidden">
              <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-50 rounded-full -mr-16 -mt-16 blur-2xl"></div>
              <div className="relative z-10">
                <h2 className="text-4xl font-display font-bold text-slate-900 mb-4 text-center">Student Onboarding</h2>
                <p className="text-slate-500 text-center mb-12">Complete your profile to generate your cloud-synced digital credentials.</p>
                
                <form onSubmit={handleRegistration} className="space-y-8">
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="space-y-3">
                      <label className="text-xs font-bold text-slate-500 ml-1 uppercase tracking-wider">Full Name</label>
                      <input name="name" required className="w-full px-6 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-2xl outline-none transition-all font-medium" placeholder="E.g. Ahmed Ali (Admin for tools)" />
                    </div>
                    <div className="space-y-3">
                      <label className="text-xs font-bold text-slate-500 ml-1 uppercase tracking-wider">Email Address</label>
                      <input name="email" type="email" required className="w-full px-6 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-2xl outline-none transition-all font-medium" placeholder="ahmed@example.com" />
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-6">
                    <div className="space-y-3">
                      <label className="text-xs font-bold text-slate-500 ml-1 uppercase tracking-wider">CNIC / ID</label>
                      <input name="cnic" required pattern="^[0-9]{5}-[0-9]{7}-[0-9]{1}$" className="w-full px-6 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-2xl outline-none transition-all font-medium" placeholder="42101-XXXXXXX-1" />
                    </div>
                    <div className="space-y-3">
                      <label className="text-xs font-bold text-slate-500 ml-1 uppercase tracking-wider">Mobile Number</label>
                      <input name="phone" required className="w-full px-6 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-2xl outline-none transition-all font-medium" placeholder="0300-XXXXXXX" />
                    </div>
                  </div>
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-500 ml-1 uppercase tracking-wider">Residential Address</label>
                    <input name="address" required className="w-full px-6 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-2xl outline-none transition-all font-medium" placeholder="Full Home Address" />
                  </div>
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-500 ml-1 uppercase tracking-wider">Select Track</label>
                    <select name="program" required className="w-full px-6 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-2xl outline-none transition-all font-medium appearance-none">
                      {PROGRAMS.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                  </div>
                  
                  <div className="space-y-3">
                    <label className="text-xs font-bold text-slate-500 ml-1 uppercase tracking-wider">Identity Photo</label>
                    <div 
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full h-40 border-2 border-dashed border-slate-200 rounded-[32px] flex flex-col items-center justify-center cursor-pointer hover:border-indigo-300 hover:bg-indigo-50/30 transition-all group"
                    >
                      <input type="file" ref={fileInputRef} hidden onChange={handleFileUpload} accept="image/*" />
                      {uploadedImage ? (
                        <img src={uploadedImage} alt="Preview" className="h-28 w-28 object-cover rounded-2xl shadow-lg border-4 border-white" />
                      ) : (
                        <>
                          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3 group-hover:bg-indigo-100 group-hover:text-indigo-600 transition-colors">
                            <svg className="w-6 h-6 text-slate-400 group-hover:text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" /></svg>
                          </div>
                          <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Upload Profile Picture</p>
                        </>
                      )}
                    </div>
                  </div>

                  <Button type="submit" isLoading={isGenerating} className="w-full h-16 text-lg" variant="secondary">
                    Register & Save to Cloud
                  </Button>
                </form>
              </div>
            </div>
          </div>
        )}

        {appState === AppState.DASHBOARD && userData && (
          <div className="max-w-4xl mx-auto space-y-16 animate-slide-up">
            <div className="text-center space-y-6">
              <h2 className="text-5xl font-display font-bold text-slate-900">Your Student Profile</h2>
              <p className="text-slate-500 text-lg max-w-xl mx-auto">Successfully registered. Your Digital ID is now active and stored in the backend.</p>
            </div>
            
            <div className="flex flex-col items-center gap-12">
              <div ref={cardRef}>
                <DigitalID user={userData} />
              </div>
              <div className="flex gap-4">
                <Button variant="secondary" onClick={downloadID} isLoading={isDownloading} className="px-10 h-14">
                  Download Digital ID
                </Button>
                <Button variant="outline" onClick={() => setAppState(AppState.REGISTRATION)} className="px-10 h-14">
                  Update Profile
                </Button>
              </div>
            </div>
          </div>
        )}

        {appState === AppState.SUPPORT && (
          <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-16 animate-slide-up">
            <div className="space-y-12">
              <div className="space-y-6">
                <h2 className="text-5xl font-display font-bold text-slate-900 leading-tight">Expert AI <br/>Support Hub</h2>
                <p className="text-slate-500 text-lg leading-relaxed">Our AI backend syncs with the Supabase database to provide real-time intent resolution.</p>
              </div>
              <div className="bg-white p-1 rounded-[40px] shadow-2xl shadow-indigo-100/30">
                <FAQSection faqs={faqs} isLoading={isLoadingFaqs} />
              </div>
            </div>
            <SupportPortal faqs={faqs} />
          </div>
        )}

        {appState === AppState.INTEGRATIONS && userData?.isAdmin && (
          <div className="max-w-5xl mx-auto space-y-12 animate-slide-up">
            <div className="flex flex-col gap-4">
              <h2 className="text-5xl font-display font-bold text-slate-900">Enterprise Meta Bridge</h2>
              <p className="text-slate-500 text-lg">Backend API control center for Meta integration services.</p>
            </div>

            <div className="grid md:grid-cols-3 gap-8">
              {integrations.map((integration) => (
                <div key={integration.platform} className="bg-white p-8 rounded-[48px] border border-slate-100 shadow-xl hover:shadow-2xl hover:border-indigo-200 transition-all duration-500 group">
                  <div className="flex justify-between items-start mb-10">
                    <div className={`w-16 h-16 rounded-[24px] flex items-center justify-center transition-transform group-hover:scale-110 shadow-lg ${
                      integration.platform === 'whatsapp' ? 'bg-emerald-50 text-emerald-600 shadow-emerald-200/50' :
                      integration.platform === 'facebook' ? 'bg-blue-50 text-blue-600 shadow-blue-200/50' :
                      'bg-fuchsia-50 text-fuchsia-600 shadow-fuchsia-200/50'
                    }`}>
                      {integration.platform === 'whatsapp' && <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.414 0 .018 5.393 0 12.029c0 2.119.554 4.187 1.605 6.006L0 24l6.115-1.604a11.787 11.787 0 005.931 1.59h.005c6.635 0 12.032-5.393 12.035-12.03a11.79 11.79 0 00-3.674-8.527z"/></svg>}
                      {integration.platform === 'facebook' && <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.04c-5.5 0-10 4.49-10 10.02 0 5 3.66 9.15 8.44 9.9v-7h-2.54v-2.9h2.54V9.85c0-2.51 1.49-3.89 3.78-3.89 1.09 0 2.23.19 2.23.19v2.47h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.45 2.9h-2.33v7a10 10 0 008.44-9.9c0-5.53-4.5-10.02-10-10.02z"/></svg>}
                      {integration.platform === 'instagram' && <svg className="w-8 h-8" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12s.014 3.667.072 4.947c.2 4.353 2.62 6.772 6.978 6.972 1.28.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.772-2.62 6.972-6.977.058-1.28.072-1.689.072-4.948s-.014-3.668-.072-4.947c-.2-4.353-2.62-6.772-6.977-6.972C15.667.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>}
                    </div>
                    <div className="flex flex-col items-end">
                      <span className={`text-[10px] font-bold uppercase tracking-widest mb-3 px-3 py-1 rounded-full ${
                        integration.status === 'connected' ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-400'
                      }`}>
                        {integration.status}
                      </span>
                      <button 
                        onClick={() => toggleIntegration(integration.platform)}
                        className={`w-14 h-7 rounded-full relative transition-all duration-300 ${integration.status === 'connected' ? 'bg-indigo-600' : 'bg-slate-200'}`}
                      >
                        <div className={`absolute top-1 w-5 h-5 bg-white rounded-full transition-all duration-300 shadow-md ${integration.status === 'connected' ? 'left-8' : 'left-1'}`}></div>
                      </button>
                    </div>
                  </div>

                  <h3 className="text-2xl font-display font-bold text-slate-900 capitalize mb-6">
                    {integration.platform} <span className="text-slate-400">Node</span>
                  </h3>

                  <div className="space-y-6">
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Secret Key</label>
                      <input type="password" readOnly value="••••••••••••••••" className="w-full text-xs px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none" />
                    </div>
                    <div className="space-y-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Interface ID</label>
                      <input type="text" readOnly value={integration.phoneNumberId || "Pending Auth"} className="w-full text-xs px-4 py-3 bg-slate-50 border border-slate-100 rounded-xl outline-none" />
                    </div>
                  </div>

                  <Button variant="ghost" className="w-full mt-8 border border-slate-100 rounded-2xl">Manage Endpoints</Button>
                </div>
              ))}
            </div>
          </div>
        )}

        {appState === AppState.FAQ_MANAGE && userData?.isAdmin && (
          <div className="max-w-4xl mx-auto space-y-12 animate-slide-up">
             <div className="flex flex-col md:flex-row justify-between items-center gap-6">
                <div>
                  <h2 className="text-5xl font-display font-bold text-slate-900">Backend Library</h2>
                  <p className="text-slate-500 mt-2">Update entries that the AI Advisor uses to ground its responses.</p>
                </div>
                <Button variant="secondary" onClick={() => setEditingFaq({ id: '', question: '', answer: '' })} className="h-14 px-8">Add Entry</Button>
             </div>

             {editingFaq && (
                <div className="bg-white p-10 rounded-[48px] border border-slate-100 shadow-2xl space-y-8 animate-slide-up">
                  <h3 className="text-2xl font-display font-bold text-slate-900">{editingFaq.id ? 'Edit Entry' : 'Create Entry'}</h3>
                  <div className="space-y-6">
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">Trigger Question</label>
                      <input className="w-full px-6 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-2xl outline-none transition-all font-medium" placeholder="E.g. What is the tuition fee?" value={editingFaq.question} onChange={e => setEditingFaq({...editingFaq, question: e.target.value})} />
                    </div>
                    <div className="space-y-2">
                      <label className="text-xs font-bold text-slate-400 uppercase tracking-widest ml-1">AI & Human Answer</label>
                      <textarea className="w-full px-6 py-4 bg-slate-50 border-2 border-transparent focus:border-indigo-100 focus:bg-white rounded-2xl outline-none transition-all font-medium h-40 resize-none" placeholder="Provide a short, specific answer..." value={editingFaq.answer} onChange={e => setEditingFaq({...editingFaq, answer: e.target.value})} />
                    </div>
                    <div className="flex gap-3">
                      <Button variant="secondary" onClick={() => saveFaq(editingFaq)} className="px-10 h-14">Commit to DB</Button>
                      <Button variant="ghost" onClick={() => setEditingFaq(null)} className="h-14">Cancel</Button>
                    </div>
                  </div>
                </div>
             )}

             <div className="bg-white p-2 rounded-[48px] shadow-2xl border border-slate-100 overflow-hidden">
               <FAQSection 
                 faqs={faqs} 
                 isLoading={isLoadingFaqs}
                 isAdmin 
                 onEdit={setEditingFaq} 
                 onDelete={deleteFaq} 
               />
             </div>
          </div>
        )}
      </main>

      <footer className="bg-white border-t border-slate-100 py-16 mt-20">
        <div className="max-w-7xl mx-auto px-6">
          <div className="flex flex-col md:flex-row justify-between items-center gap-8">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 gradient-brand rounded-xl flex items-center justify-center text-white font-bold text-xs">S</div>
              <span className="font-display font-bold text-lg tracking-tight text-slate-900">SAYLANI <span className="text-indigo-600">TECH</span></span>
            </div>
            <p className="text-slate-400 text-sm font-medium">© {new Date().getFullYear()} Saylani Tech. Integrated Backend Cluster: Active.</p>
            <div className="flex gap-6">
               <a href="#" className="text-slate-400 hover:text-indigo-600 text-sm font-bold transition-colors">Privacy</a>
               <a href="#" className="text-slate-400 hover:text-indigo-600 text-sm font-bold transition-colors">Terms</a>
               <a href="#" className="text-slate-400 hover:text-indigo-600 text-sm font-bold transition-colors">Support</a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
