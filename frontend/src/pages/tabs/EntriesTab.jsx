import React from 'react';
import CSVTable from '@/components/CSVTable';

const EntriesTab = ({ eventData }) => {
  return (
    <div>
      <CSVTable eventData={eventData} />
    </div>
  );
};

export default EntriesTab;