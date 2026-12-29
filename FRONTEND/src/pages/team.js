import jedPhoto from '@/assets/jed.webp';
import joshPhoto from '@/assets/josh.webp';
import zachPhoto from '@/assets/zach.webp';

// Change bios and links only with the team. The first member is the one the jeep meets first.
export const TEAM = [
  {
    name: 'Jed',
    role: 'Project Manager & Lead Developer',
    bio: 'Jed Zephan N. Somera built the frontend of the original CampusOrbit, then came back after it was finished to lead the project and rebuild it as open source. He is a Computer Science freshman and AWS Cloud Club Security lead who splits his time between lifting weights and debugging stateless JWT systems. He firmly believes that if it isn’t in a README, it didn’t happen.',
    photo: jedPhoto,
    facePosition: 'object-[50%_12%]',
    socials: {
      instagram: 'https://www.instagram.com/06_zzz.z/',
      facebook: 'https://www.facebook.com/zzz.zephan',
      linkedin: 'https://www.linkedin.com/in/jed-somera/',
      github: 'https://github.com/takezo06',
    },
  },
  {
    name: 'Zach',
    role: 'Backend Developer',
    bio: 'Zach built the original CampusOrbit’s backend with Josh, on caffeine, sheer willpower and offerings to the MySQL gods. He specializes in websites that work perfectly on his machine, held together by a single !important tag he is too afraid to delete. Without the version he helped build, there would have been nothing to rebuild.',
    photo: zachPhoto,
    facePosition: 'object-[50%_45%]',
    socials: {
      instagram: 'https://www.instagram.com/tia.zach/',
      facebook: 'https://www.facebook.com/zach.enrico.3',
      linkedin: 'https://www.linkedin.com/in/zach-tia-36796737b/',
      github: 'https://github.com/zachenricotia-design',
    },
  },
  {
    name: 'Josh',
    role: 'Backend Developer',
    bio: 'Joshua Papica was the other half of the original backend, and treated it like a puzzle to take apart and master. He understands APIs faster than most and runs on late-night ideas and “final_final_v3” energy. He is equally dangerous and valuable around production systems, and the first CampusOrbit was better for both.',
    photo: joshPhoto,
    facePosition: 'object-[50%_52%]',
    posterPosition: 'object-[50%_72%]', // His face is low in a tall photo
    socials: {
      instagram: 'https://www.instagram.com/joshuayacob/',
      facebook: 'https://www.facebook.com/joshuayacobpapica19',
      linkedin: 'https://www.linkedin.com/in/joshuapapica/',
      github: 'https://github.com/yacobpapica-oss',
    },
  },
];
