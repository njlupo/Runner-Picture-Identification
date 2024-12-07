import React from 'react';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';

const PhotoSearchTabs = ({ activeTab, onTabChange, hasUser }) => {
  return (
    <div className="w-full bg-gray-950/95 backdrop-blur-sm border-b border-gray-800/50 shadow-lg">
      <div className="max-w-7xl mx-auto px-4">
        <Tabs value={activeTab} onValueChange={onTabChange} className="w-full">
          <TabsList className="bg-transparent w-full flex justify-center gap-1">
            <TabsTrigger 
              value="athlete" 
              className="relative px-8 py-2 text-base font-medium
                data-[state=active]:bg-indigo-600 data-[state=active]:text-white
                data-[state=inactive]:bg-gray-900 data-[state=inactive]:text-gray-300
                transition-all duration-200 ease-in-out
                shadow-sm data-[state=active]:shadow-indigo-500/30
                before:absolute before:inset-0 before:bg-indigo-600/0
                hover:before:bg-indigo-600/10 before:transition-colors"
            >
              Athlete Photos
            </TabsTrigger>
            <TabsTrigger 
              value="team"
              className="relative px-8 py-2 text-base font-medium
                data-[state=active]:bg-indigo-600 data-[state=active]:text-white
                data-[state=inactive]:bg-gray-900 data-[state=inactive]:text-gray-300
                transition-all duration-200 ease-in-out
                shadow-sm data-[state=active]:shadow-indigo-500/30
                before:absolute before:inset-0 before:bg-indigo-600/0
                hover:before:bg-indigo-600/10 before:transition-colors"
            >
              Team Photos
            </TabsTrigger>
            {hasUser && (
              <TabsTrigger 
                value="your-photos"
                className="relative px-8 py-2 text-base font-medium
                  data-[state=active]:bg-indigo-600 data-[state=active]:text-white
                  data-[state=inactive]:bg-gray-900 data-[state=inactive]:text-gray-300
                  transition-all duration-200 ease-in-out
                  shadow-sm data-[state=active]:shadow-indigo-500/30
                  before:absolute before:inset-0 before:bg-indigo-600/0
                  hover:before:bg-indigo-600/10 before:transition-colors"
              >
                Your Photos
              </TabsTrigger>
            )}
          </TabsList>
        </Tabs>
      </div>
    </div>
  );
};

export default PhotoSearchTabs;