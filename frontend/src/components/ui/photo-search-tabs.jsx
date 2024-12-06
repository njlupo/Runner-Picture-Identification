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
              className="px-8 py-2 text-base font-medium
                data-[state=active]:bg-indigo-600 data-[state=active]:text-white
                data-[state=inactive]:bg-gray-900 data-[state=inactive]:text-gray-300
                hover:bg-indigo-600/80 hover:text-white
                transition-all duration-200 ease-in-out
                shadow-sm data-[state=active]:shadow-indigo-500/30"
            >
              Athlete Photos
            </TabsTrigger>
            <TabsTrigger 
              value="team"
              className="px-8 py-2 text-base font-medium
                data-[state=active]:bg-indigo-600 data-[state=active]:text-white
                data-[state=inactive]:bg-gray-900 data-[state=inactive]:text-gray-300
                hover:bg-indigo-600/80 hover:text-white
                transition-all duration-200 ease-in-out
                shadow-sm data-[state=active]:shadow-indigo-500/30"
            >
              Team Photos
            </TabsTrigger>
            {hasUser && (
              <TabsTrigger 
                value="your-photos"
                className="px-8 py-2 text-base font-medium
                  data-[state=active]:bg-indigo-600 data-[state=active]:text-white
                  data-[state=inactive]:bg-gray-900 data-[state=inactive]:text-gray-300
                  hover:bg-indigo-600/80 hover:text-white
                  transition-all duration-200 ease-in-out
                  shadow-sm data-[state=active]:shadow-indigo-500/30"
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