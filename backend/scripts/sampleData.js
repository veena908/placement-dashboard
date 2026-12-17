const student = (studentId, name, department, cgpa, aptitude, coding, communication) =>
  ({ studentId, name, department, cgpa, aptitude, coding, communication });

exports.students = [
  student('101', 'Rahul', 'CSE', 8.5, 80, 90, 75),
  student('102', 'Priya', 'ECE', 7.2, 70, 65, 80),
  student('103', 'Arjun', 'CSM', 6.8, 85, 90, 85),
  student('104', 'Sneha', 'CSE', 9.1, 90, 95, 90),
  student('105', 'Kiran', 'IT', 7.5, 55, 80, 70),
  student('106', 'Meena', 'ECE', 7.8, 75, 60, 65),
];

exports.companies = [
  { name: 'Company B', key: 'companyB', order: 1, seats: 2, cgpa: 7.5, aptitude: 70, coding: 60, communication: 60,
    weights: { aptitude: 50, coding: 30, communication: 20 } },
  { name: 'Company A', key: 'companyA', order: 2, seats: 2, cgpa: 7.0, aptitude: 60, coding: 50, communication: 50,
    weights: { aptitude: 30, coding: 40, communication: 30 } },
];
