import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Mail, Camera, CreditCard, Search, User } from 'lucide-react';

const SubscriptionInfo = () => {
  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-12">
      <div className="text-center mb-12">
        <h2 className="text-3xl font-bold text-white mb-3">Season Pass Subscription</h2>
        <p className="text-lg text-gray-400">Get unlimited access to all your race photos for the entire season</p>
      </div>

      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {/* How it Works Card */}
        <Card className="bg-gray-900/40 border-gray-800 text-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-2xl">
              <CreditCard className="h-6 w-6 text-[#B91C1C]" />
              How It Works
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-gray-300">
            <p>Subscribe for just $10 to get access to all your photos for the entire season. One subscription covers all photos for a single athlete.</p>
          </CardContent>
        </Card>

        {/* Photo Delivery Card */}
        <Card className="bg-gray-900/40 border-gray-800 text-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-2xl">
              <Mail className="h-6 w-6 text-[#B91C1C]" />
              Automatic Delivery
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-gray-300">
            <p>After each race, we'll automatically email you all your new photos. No need to keep checking back - they'll come straight to your inbox!</p>
          </CardContent>
        </Card>

        {/* Finding Photos Card */}
        <Card className="bg-gray-900/40 border-gray-800 text-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-2xl">
              <Search className="h-6 w-6 text-[#B91C1C]" />
              Finding Photos
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-gray-300">
            <p>Search for athletes by name or browse team photos to find your pictures. Once subscribed, you'll have instant access to all photos of your registered athlete.</p>
          </CardContent>
        </Card>
      </div>

      <div className="mt-12 bg-gray-900/40 border border-gray-800 rounded-lg p-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex-1 text-center md:text-left">
            <h3 className="text-2xl font-bold text-white mb-2">Ready to Get Started?</h3>
            <p className="text-gray-400">Search for an athlete or team above to find their photos and subscribe.</p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex items-center gap-2 text-gray-300 bg-gray-800/50 px-4 py-2 rounded-lg">
              <Camera className="h-5 w-5 text-[#B91C1C]" />
              <span>Instant Access</span>
            </div>
            <div className="flex items-center gap-2 text-gray-300 bg-gray-800/50 px-4 py-2 rounded-lg">
              <User className="h-5 w-5 text-[#B91C1C]" />
              <span>One Athlete</span>
            </div>
            <div className="flex items-center gap-2 text-gray-300 bg-gray-800/50 px-4 py-2 rounded-lg">
              <CreditCard className="h-5 w-5 text-[#B91C1C]" />
              <span>$10/Season</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SubscriptionInfo;