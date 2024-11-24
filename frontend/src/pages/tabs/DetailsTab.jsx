import React, { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, Calendar, Trophy, Target, Layers, Award, MapPin, School, Clock, Star } from 'lucide-react';

const StatsCard = ({ icon: Icon, title, value, description }) => (
  <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50 overflow-hidden group hover:border-blue-500/20 transition-colors duration-300">
    <CardContent className="p-6">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-sm font-medium text-gray-400">{title}</p>
          <h4 className="mt-2 text-2xl font-bold text-white group-hover:text-blue-400 transition-colors">{value}</h4>
          {description && (
            <p className="mt-1 text-sm text-gray-500">{description}</p>
          )}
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
            {secondaryLabel && (
              <span className="text-gray-500 text-xs">({secondaryLabel})</span>
            )}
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
  const { detailed_stats, meet_info, entries = [] } = eventData || {};

  // Enhanced data processing using useMemo to optimize performance
  const {
    schoolsData,
    townsData,
    eventTimingData,
    averageAgeByDivision,
    genderDistribution,
    eventsData,
    divisionsData,
    maxCounts
  } = useMemo(() => {
    // Process schools
    const schoolsMap = entries.reduce((acc, entry) => {
      if (entry.school) {
        acc[entry.school] = (acc[entry.school] || 0) + 1;
      }
      return acc;
    }, {});

    // Process towns/cities
    const townsMap = entries.reduce((acc, entry) => {
      if (entry.city) {
        acc[entry.city] = (acc[entry.city] || 0) + 1;
      }
      return acc;
    }, {});

    // Process event timing
    const eventTimingMap = entries.reduce((acc, entry) => {
      if (entry.event_time) {
        const hour = entry.event_time.split(':')[0];
        const timeSlot = `${hour}:00`;
        acc[timeSlot] = (acc[timeSlot] || 0) + 1;
      }
      return acc;
    }, {});

    // Calculate average age by division
    const agesByDivision = entries.reduce((acc, entry) => {
      if (entry.division && entry.age) {
        if (!acc[entry.division]) {
          acc[entry.division] = { sum: 0, count: 0 };
        }
        acc[entry.division].sum += parseInt(entry.age);
        acc[entry.division].count += 1;
      }
      return acc;
    }, {});

    // Process gender distribution
    const genderDist = entries.reduce((acc, entry) => {
      if (entry.gender) {
        acc[entry.gender] = (acc[entry.gender] || 0) + 1;
      }
      return acc;
    }, {});

    // Format data for charts
    const formatDataArray = (data, limit = 5) => 
      Object.entries(data)
        .map(([label, value]) => ({ label, value }))
        .sort((a, b) => b.value - a.value)
        .slice(0, limit);

    const eventsArray = Object.entries(detailed_stats?.entries_by_event || {})
      .map(([event, count]) => ({
        label: event,
        value: count
      }))
      .sort((a, b) => b.value - a.value);

    const divisionsArray = Object.entries(detailed_stats?.entries_by_division || {})
      .map(([division, count]) => ({
        label: division,
        value: count,
        secondaryLabel: agesByDivision[division] 
          ? `avg age ${(agesByDivision[division].sum / agesByDivision[division].count).toFixed(1)}`
          : null
      }))
      .sort((a, b) => b.value - a.value);

    // Find maximum values
    const maxCounts = {
      events: Math.max(...eventsArray.map(d => d.value)),
      divisions: Math.max(...divisionsArray.map(d => d.value)),
      schools: Math.max(...Object.values(schoolsMap)),
      towns: Math.max(...Object.values(townsMap)),
      timing: Math.max(...Object.values(eventTimingMap))
    };

    return {
      schoolsData: formatDataArray(schoolsMap),
      townsData: formatDataArray(townsMap),
      eventTimingData: formatDataArray(eventTimingMap),
      averageAgeByDivision: agesByDivision,
      genderDistribution: genderDist,
      eventsData: eventsArray,
      divisionsData: divisionsArray,
      maxCounts
    };
  }, [entries, detailed_stats]);

  const formatDate = (dateStr) => {
    if (!dateStr) return 'N/A';
    if (dateStr.length === 8) {
      const year = dateStr.substring(0, 4);
      const month = dateStr.substring(4, 6);
      const day = dateStr.substring(6, 8);
      return `${month}/${day}/${year}`;
    }
    return dateStr;
  };

  return (
    <div className="space-y-6">
      {/* Overview Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          icon={Users}
          title="Total Athletes"
          value={detailed_stats?.total_athletes || 0}
          description="Unique participants"
        />
        <StatsCard
          icon={Trophy}
          title="Total Entries"
          value={detailed_stats?.total_entries || 0}
          description="Across all events"
        />
        <StatsCard
          icon={Target}
          title="Events"
          value={detailed_stats?.events_count || 0}
          description="Different competitions"
        />
        <StatsCard
          icon={School}
          title="Schools"
          value={schoolsData.length || 0}
          description="Participating institutions"
        />
      </div>

      {/* Meet Information */}
      <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-blue-400" />
            Meet Information
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-4">
            <div>
              <p className="text-sm font-medium text-gray-400">Meet Name</p>
              <p className="mt-1 text-white">{meet_info?.name || 'N/A'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-400">Date</p>
              <p className="mt-1 text-white">{formatDate(meet_info?.meet_date)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-400">Location</p>
              <p className="mt-1 text-white">{meet_info?.location || 'N/A'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-400">Host</p>
              <p className="mt-1 text-white">{meet_info?.host || 'N/A'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-400">Gender Distribution</p>
              <p className="mt-1 text-white">
                {Object.entries(genderDistribution)
                  .map(([gender, count]) => `${gender}: ${count}`)
                  .join(' / ') || 'N/A'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Two Column Layout for Distribution Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Events Distribution */}
        <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-blue-400" />
              Events Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <BarGraph data={eventsData} maxValue={maxCounts.events} />
          </CardContent>
        </Card>

        {/* Divisions Distribution */}
        <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="w-5 h-5 text-blue-400" />
              Divisions Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <BarGraph data={divisionsData} maxValue={maxCounts.divisions} />
          </CardContent>
        </Card>

        {/* Schools Distribution */}
        <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <School className="w-5 h-5 text-blue-400" />
              Top Schools
            </CardTitle>
          </CardHeader>
          <CardContent>
            <BarGraph data={schoolsData} maxValue={maxCounts.schools} />
          </CardContent>
        </Card>

        {/* Towns Distribution */}
        <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-blue-400" />
              Top Cities
            </CardTitle>
          </CardHeader>
          <CardContent>
            <BarGraph data={townsData} maxValue={maxCounts.towns} />
          </CardContent>
        </Card>

        {/* Event Timing Distribution */}
        <Card className="bg-gray-900/50 backdrop-blur-sm border border-gray-800/50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-400" />
              Event Timing Distribution
            </CardTitle>
          </CardHeader>
          <CardContent>
            <BarGraph data={eventTimingData} maxValue={maxCounts.timing} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default DetailsTab;