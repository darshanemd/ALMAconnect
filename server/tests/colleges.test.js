import { describe, it, expect } from 'vitest';
import College from '../models/College.js';
import { sortColleges as sortServerColleges } from '../routes/colleges.js';
import {
  PRIMARY_COLLEGE_ID,
  sortColleges as sortClientColleges,
  getPrimaryCollege,
  resolveCollegeById
} from '../../src/utils/colleges.js';

describe('College Model Persistence Fields', () => {
  it('retains established and adminEmail in College Mongoose schema', () => {
    const doc = new College({
      id: 'col-1',
      name: 'Government Engineering College',
      code: 'GEC',
      location: 'Chitradurga Karnataka',
      established: 2007,
      adminEmail: 'admin@gec.ac.in',
      departments: ['Computer Science']
    });

    const plain = doc.toObject();
    expect(plain.established).toBe(2007);
    expect(plain.adminEmail).toBe('admin@gec.ac.in');
  });
});

describe('College Ordering and Sign-up Resolution', () => {
  const unorderedColleges = [
    { id: 'col-4', name: 'BMS College of Engineering', code: 'BMSCE' },
    { id: 'col-2', name: 'RV College of Engineering', code: 'RVCE' },
    { id: 'col-10', name: 'Another Institute', code: 'AI' },
    { id: 'col-1', name: 'Government Engineering College', code: 'GEC' },
    { id: 'col-3', name: 'PES University', code: 'PESU' }
  ];

  it('sorts colleges with col-1 first and numeric id order on server', () => {
    const sorted = sortServerColleges(unorderedColleges);
    expect(sorted.map(c => c.id)).toEqual(['col-1', 'col-2', 'col-3', 'col-4', 'col-10']);
    expect(sorted[0].name).toBe('Government Engineering College');
  });

  it('sorts colleges with col-1 first and numeric id order on client', () => {
    const sorted = sortClientColleges(unorderedColleges);
    expect(sorted.map(c => c.id)).toEqual(['col-1', 'col-2', 'col-3', 'col-4', 'col-10']);
  });

  it('resolves primary college to col-1 even when cached array starts with col-4', () => {
    const primary = getPrimaryCollege(unorderedColleges);
    expect(primary.id).toBe(PRIMARY_COLLEGE_ID);
    expect(primary.name).toBe('Government Engineering College');
  });

  it('preserves updated col-1 name from server over static fallback', () => {
    const customColleges = [
      { id: 'col-4', name: 'BMS College of Engineering', code: 'BMSCE' },
      { id: 'col-1', name: 'GEC Chamarajanagar', code: 'GEC' }
    ];
    const primary = getPrimaryCollege(customColleges);
    expect(primary.name).toBe('GEC Chamarajanagar');
    expect(resolveCollegeById(customColleges, 'col-1').name).toBe('GEC Chamarajanagar');
  });

  it('falls back to static Government Engineering College when colleges list is empty', () => {
    const primary = getPrimaryCollege([]);
    expect(primary.id).toBe('col-1');
    expect(primary.name).toBe('Government Engineering College');
  });
});
