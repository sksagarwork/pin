import React, { useState } from 'react';
import { SchedulerProvider } from './context/SchedulerContext';
import { Navigation } from './components/Navigation';
import { Dashboard } from './pages/Dashboard';
import { UploadPage } from './pages/Upload';
import { QueuePage } from './pages/Queue';
import { HistoryPage } from './pages/History';
import { SettingsPage } from './pages/Settings';
import { AboutPage } from './pages/About';
import { ExtensionConsole } from './components/ExtensionConsole';
import { AutoPilotProgress } from './components/AutoPilotProgress';

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [showConsole, setShowConsole] = useState<boolean>(false);

  // Render the corresponding sub-page
  const renderPageContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return <Dashboard />;
      case 'upload':
        return <UploadPage />;
      case 'queue':
        return <QueuePage />;
      case 'history':
        return <HistoryPage />;
      case 'settings':
        return <SettingsPage />;
      case 'about':
        return <AboutPage />;
      default:
        return <Dashboard />;
    }
  };

  return (
    <SchedulerProvider>
      <div className="flex bg-[#050505] min-h-screen text-white font-sans antialiased overflow-hidden">
        {/* Navigation Sidebar */}
        <Navigation
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          showConsole={showConsole}
          setShowConsole={setShowConsole}
        />

        {/* Main Content Viewport */}
        <main className="flex-1 p-8 overflow-y-auto h-screen relative">
          <div className="max-w-7xl mx-auto pb-16">
            {renderPageContent()}
          </div>
        </main>

        {/* Sliding Sandbox Simulation Log console */}
        {showConsole && (
          <ExtensionConsole onClose={() => setShowConsole(false)} />
        )}
      </div>
      <AutoPilotProgress />
    </SchedulerProvider>
  );
}
