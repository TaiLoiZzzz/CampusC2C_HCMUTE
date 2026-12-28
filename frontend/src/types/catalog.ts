export type FacultyCode = "FIT" | "FME" | "FEEE" | "FE" | "FCE";
export type CourseScope = "GENERAL" | "MAJOR";
export type ZoneType = "CAMPUS_SAFE" | "DORM" | "OUTER_GATE";

export interface Faculty {
  id: number;
  code: FacultyCode;
  name: string;
  slug: string;
}

export interface Course {
  id: number;
  course_code: string;
  course_name: string;
  credits: number;
  slug: string;
  scope_type: CourseScope;
  faculty_id: number | null;
  faculty_code?: FacultyCode | null;
  faculty_name?: string | null;
}

export interface MeetupSpot {
  id: number;
  code: string;
  name: string;
  lat: number;
  lng: number;
  zone_type: ZoneType;
}

export interface CatalogFilters {
  faculties: Faculty[];
  courses: Course[];
  meetup_spots: MeetupSpot[];
}
