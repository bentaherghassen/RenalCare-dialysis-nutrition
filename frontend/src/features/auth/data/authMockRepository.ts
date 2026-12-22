import { PatientProfile } from '../domain/types';

export const authMockRepository = {
  listProfiles(): PatientProfile[] {
    return [];
  },

  findProfileById(_profileId: string): PatientProfile | undefined {
    return undefined;
  },
};
