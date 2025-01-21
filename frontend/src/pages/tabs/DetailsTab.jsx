import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, Trophy, Target, Layers, Award, MapPin, School } from 'lucide-react';

const StatsCard = ({ icon: Icon, title, value, description }) => (
  <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50 overflow-hidden group hover:border-blue-500/20 transition-colors duration-300">
    <CardContent className="p-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-400">{title}</p>
          <h4 className="mt-2 text-2xl font-bold text-white group-hover:text-blue-400 transition-colors">{value}</h4>
          {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
        </div>
        <div className="p-2 bg-blue-500/10 rounded-xl group-hover:bg-blue-500/20 transition-colors">
          <Icon className="w-6 h-6 text-blue-400" />
        </div>
      </div>
    </CardContent>
  </Card>
);

const BarGraph = ({ data, maxValue }) => (
  <div className="space-y-3">
    {data.map(({ label, value, secondaryLabel }) => (
      <div key={label} className="space-y-1">
        <div className="flex justify-between text-sm">
          <div className="flex items-center gap-2">
            <span className="text-gray-300 font-medium">{label}</span>
            {secondaryLabel && <span className="text-gray-500 text-xs">({secondaryLabel})</span>}
          </div>
          <span className="text-gray-400 font-medium">{value}</span>
        </div>
        <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
          <div 
            className="h-full bg-gradient-to-r from-blue-600 to-blue-400 rounded-full transition-all duration-500"
            style={{ width: `${(value / maxValue) * 100}%` }}
          />
        </div>
      </div>
    ))}
  </div>
);

const DetailsTab = ({ eventData }) => {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!eventData?.entries) return;

    try {
      const entries = eventData.entries;
      console.log('Processing entries:', entries.length);

      const statsAccumulator = entries.reduce((acc, entry) => {
        // Track unique athletes using ANetAthleteId
        if (entry.ANetAthleteId) acc.athletes.add(entry.ANetAthleteId);
        
        // Track events using Division and Distance/Meters
        const eventName = `${entry.Division} ${entry.Distance || entry.Meters}m`;
        if (eventName) acc.eventCounts[eventName] = (acc.eventCounts[eventName] || 0) + 1;
        
        // Track schools using TeamName
        if (entry.TeamName) acc.schoolCounts[entry.TeamName] = (acc.schoolCounts[entry.TeamName] || 0) + 1;
        
        // Track divisions
        if (entry.Division) {
          acc.divisionCounts[entry.Division] = (acc.divisionCounts[entry.Division] || 0) + 1;
          
          // Calculate age from Birthdate if available
          if (entry.Birthdate) {
            try {
              const birthDate = new Date(entry.Birthdate);
              const today = new Date();
              const age = today.getFullYear() - birthDate.getFullYear();
              
              if (!acc.divisionAges[entry.Division]) {
                acc.divisionAges[entry.Division] = { sum: 0, count: 0 };
              }
              acc.divisionAges[entry.Division].sum += age;
              acc.divisionAges[entry.Division].count += 1;
            } catch (e) {
              console.warn('Invalid birthdate:', entry.Birthdate);
            }
          }
        }
        
        // Track cities using Team City
        if (entry["Team City"]) acc.cityCounts[entry["Team City"]] = (acc.cityCounts[entry["Team City"]] || 0) + 1;
        
        return acc;
      }, {
        athletes: new Set(),
        eventCounts: {},
        schoolCounts: {},
        divisionCounts: {},
        divisionAges: {},
        cityCounts: {}
      });

      const eventsData = Object.entries(statsAccumulator.eventCounts)
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value);

      const divisionsData = Object.entries(statsAccumulator.divisionCounts)
        .map(([division, value]) => ({
          label: division,
          value,
          secondaryLabel: statsAccumulator.divisionAges[division] 
            ? `avg age ${(statsAccumulator.divisionAges[division].sum / statsAccumulator.divisionAges[division].count).toFixed(1)}`
            : null
        }))
        .sort((a, b) => b.value - a.value);

      const schoolsData = Object.entries(statsAccumulator.schoolCounts)
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 5);

      const citiesData = Object.entries(statsAccumulator.cityCounts)
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 5);

      const maxCounts = {
        events: Math.max(...eventsData.map(d => d.value)),
        divisions: Math.max(...divisionsData.map(d => d.value)),
        schools: Math.max(...schoolsData.map(d => d.value)),
        cities: Math.max(...citiesData.map(d => d.value))
      };

      setStats({
        totalAthletes: statsAccumulator.athletes.size,
        totalEntries: entries.length,
        eventsCount: Object.keys(statsAccumulator.eventCounts).length,
        schoolsCount: Object.keys(statsAccumulator.schoolCounts).length,
        eventsData,
        divisionsData,
        schoolsData,
        citiesData,
        maxCounts
      });
      setError(null);
    } catch (error) {
      console.error('Error processing data:', error);
      setError(error.message);
      setStats(null);
    }
  }, [eventData?.entries]);

  if (error) {
    return <div className="text-red-500">Error loading statistics: {error}</div>;
  }

  if (!stats) {
    return <div className="text-white">Loading statistics...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          icon={Users}
          title="Total Athletes"
          value={stats.totalAthletes}
          description="Unique participants"
        />
        <StatsCard
          icon={Trophy}
          title="Total Entries"
          value={stats.totalEntries}
          description="Across all events"
        />
        <StatsCard
          icon={Target}
          title="Events"
          value={stats.eventsCount}
          description="Different competitions"
        />
        <StatsCard
          icon={School}
          title="Schools"
          value={stats.schoolsCount}
          description="Participating institutions"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-400" />
              Events Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <BarGraph data={stats.eventsData} maxValue={stats.maxCounts.events} />
          </CardContent>
        </Card>

        <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-5 h-5 text-blue-400" />
              Divisions Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <BarGraph data={stats.divisionsData} maxValue={stats.maxCounts.divisions} />
          </CardContent>
        </Card>

        <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <School className="w-5 h-5 text-blue-400" />
              Top Schools
            </CardTitle>
          </CardHeader>
          <CardContent>
            <BarGraph data={stats.schoolsData} maxValue={stats.maxCounts.schools} />
          </CardContent>
        </Card>

        <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-blue-400" />
              Top Cities
            </CardTitle>
          </CardHeader>
          <CardContent>
            <BarGraph data={stats.citiesData} maxValue={stats.maxCounts.cities} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default DetailsTab;