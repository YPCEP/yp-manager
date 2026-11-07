import { FormDef, FormSelect } from "@/components/ui-custom/Form";
import { apiUrl } from "@/lib/api/utils";
import { toast } from "react-toastify";

const countries = [
    { label: "Afghanistan", key: "AF" },
    { label: "Åland Islands", key: "AX" },
    { label: "Albania", key: "AL" },
    { label: "Algeria", key: "DZ" },
    { label: "American Samoa", key: "AS" },
    { label: "Andorra", key: "AD" },
    { label: "Angola", key: "AO" },
    { label: "Anguilla", key: "AI" },
    { label: "Antarctica", key: "AQ" },
    { label: "Antigua and Barbuda", key: "AG" },
    { label: "Argentina", key: "AR" },
    { label: "Armenia", key: "AM" },
    { label: "Aruba", key: "AW" },
    { label: "Australia", key: "AU" },
    { label: "Austria", key: "AT" },
    { label: "Azerbaijan", key: "AZ" },
    { label: "Bahamas", key: "BS" },
    { label: "Bahrain", key: "BH" },
    { label: "Bangladesh", key: "BD" },
    { label: "Barbados", key: "BB" },
    { label: "Belarus", key: "BY" },
    { label: "Belgium", key: "BE" },
    { label: "Belize", key: "BZ" },
    { label: "Benin", key: "BJ" },
    { label: "Bermuda", key: "BM" },
    { label: "Bhutan", key: "BT" },
    { label: "Bolivia", key: "BO" },
    { label: "Bosnia and Herzegovina", key: "BA" },
    { label: "Botswana", key: "BW" },
    { label: "Bouvet Island", key: "BV" },
    { label: "Brazil", key: "BR" },
    { label: "British Indian Ocean Territory", key: "IO" },
    { label: "Brunei", key: "BN" },
    { label: "Bulgaria", key: "BG" },
    { label: "Burkina Faso", key: "BF" },
    { label: "Burundi", key: "BI" },
    { label: "Cambodia", key: "KH" },
    { label: "Cameroon", key: "CM" },
    { label: "Canada", key: "CA" },
    { label: "Cabo Verde", key: "CV" },
    { label: "Cayman Islands", key: "KY" },
    { label: "Central African Republic", key: "CF" },
    { label: "Chad", key: "TD" },
    { label: "Chile", key: "CL" },
    { label: "China", key: "CN" },
    { label: "Christmas Island", key: "CX" },
    { label: "Cocos (Keeling) Islands", key: "CC" },
    { label: "Colombia", key: "CO" },
    { label: "Comoros", key: "KM" },
    { label: "Congo (Brazzaville)", key: "CG" },
    { label: "Congo (Kinshasa)", key: "CD" },
    { label: "Cook Islands", key: "CK" },
    { label: "Costa Rica", key: "CR" },
    { label: "Cote d'Ivoire", key: "CI" },
    { label: "Croatia", key: "HR" },
    { label: "Cuba", key: "CU" },
    { label: "Cyprus", key: "CY" },
    { label: "Czechia", key: "CZ" },
    { label: "Denmark", key: "DK" },
    { label: "Djibouti", key: "DJ" },
    { label: "Dominica", key: "DM" },
    { label: "Dominican Republic", key: "DO" },
    { label: "Ecuador", key: "EC" },
    { label: "Egypt", key: "EG" },
    { label: "El Salvador", key: "SV" },
    { label: "Equatorial Guinea", key: "GQ" },
    { label: "Eritrea", key: "ER" },
    { label: "Estonia", key: "EE" },
    { label: "Ethiopia", key: "ET" },
    { label: "Falkland Islands (Malvinas)", key: "FK" },
    { label: "Faroe Islands", key: "FO" },
    { label: "Fiji", key: "FJ" },
    { label: "Finland", key: "FI" },
    { label: "France", key: "FR" },
    { label: "French Guiana", key: "GF" },
    { label: "French Polynesia", key: "PF" },
    { label: "French Southern Territories", key: "TF" },
    { label: "Gabon", key: "GA" },
    { label: "Gambia", key: "GM" },
    { label: "Georgia", key: "GE" },
    { label: "Germany", key: "DE" },
    { label: "Ghana", key: "GH" },
    { label: "Gibraltar", key: "GI" },
    { label: "Greece", key: "GR" },
    { label: "Greenland", key: "GL" },
    { label: "Grenada", key: "GD" },
    { label: "Guadeloupe", key: "GP" },
    { label: "Guam", key: "GU" },
    { label: "Guatemala", key: "GT" },
    { label: "Guernsey", key: "GG" },
    { label: "Guinea", key: "GN" },
    { label: "Guinea-Bissau", key: "GW" },
    { label: "Guyana", key: "GY" },
    { label: "Haiti", key: "HT" },
    { label: "Heard Island and McDonald Islands", key: "HM" },
    { label: "Vatican City", key: "VA" },
    { label: "Honduras", key: "HN" },
    { label: "Hong Kong", key: "HK" },
    { label: "Hungary", key: "HU" },
    { label: "Iceland", key: "IS" },
    { label: "India", key: "IN" },
    { label: "Indonesia", key: "ID" },
    { label: "Iran", key: "IR" },
    { label: "Iraq", key: "IQ" },
    { label: "Ireland", key: "IE" },
    { label: "Isle of Man", key: "IM" },
    { label: "Israel", key: "IL" },
    { label: "Italy", key: "IT" },
    { label: "Jamaica", key: "JM" },
    { label: "Japan", key: "JP" },
    { label: "Jersey", key: "JE" },
    { label: "Jordan", key: "JO" },
    { label: "Kazakhstan", key: "KZ" },
    { label: "Kenya", key: "KE" },
    { label: "Kiribati", key: "KI" },
    { label: "North Korea", key: "KP" },
    { label: "South Korea", key: "KR" },
    { label: "Kuwait", key: "KW" },
    { label: "Kyrgyzstan", key: "KG" },
    { label: "Laos", key: "LA" },
    { label: "Latvia", key: "LV" },
    { label: "Lebanon", key: "LB" },
    { label: "Lesotho", key: "LS" },
    { label: "Liberia", key: "LR" },
    { label: "Libya", key: "LY" },
    { label: "Liechtenstein", key: "LI" },
    { label: "Lithuania", key: "LT" },
    { label: "Luxembourg", key: "LU" },
    { label: "Macao", key: "MO" },
    { label: "North Macedonia", key: "MK" },
    { label: "Madagascar", key: "MG" },
    { label: "Malawi", key: "MW" },
    { label: "Malaysia", key: "MY" },
    { label: "Maldives", key: "MV" },
    { label: "Mali", key: "ML" },
    { label: "Malta", key: "MT" },
    { label: "Marshall Islands", key: "MH" },
    { label: "Martinique", key: "MQ" },
    { label: "Mauritania", key: "MR" },
    { label: "Mauritius", key: "MU" },
    { label: "Mayotte", key: "YT" },
    { label: "Mexico", key: "MX" },
    { label: "Micronesia, Federated States of", key: "FM" },
    { label: "Moldova", key: "MD" },
    { label: "Monaco", key: "MC" },
    { label: "Mongolia", key: "MN" },
    { label: "Montserrat", key: "MS" },
    { label: "Morocco", key: "MA" },
    { label: "Mozambique", key: "MZ" },
    { label: "Myanmar", key: "MM" },
    { label: "Namibia", key: "NA" },
    { label: "Nauru", key: "NR" },
    { label: "Nepal", key: "NP" },
    { label: "Netherlands", key: "NL" },
    { label: "Netherlands Antilles (former)", key: "AN" },
    { label: "New Caledonia", key: "NC" },
    { label: "New Zealand", key: "NZ" },
    { label: "Nicaragua", key: "NI" },
    { label: "Niger", key: "NE" },
    { label: "Nigeria", key: "NG" },
    { label: "Niue", key: "NU" },
    { label: "Norfolk Island", key: "NF" },
    { label: "Northern Mariana Islands", key: "MP" },
    { label: "Norway", key: "NO" },
    { label: "Oman", key: "OM" },
    { label: "Pakistan", key: "PK" },
    { label: "Palau", key: "PW" },
    { label: "Palestine", key: "PS" },
    { label: "Panama", key: "PA" },
    { label: "Papua New Guinea", key: "PG" },
    { label: "Paraguay", key: "PY" },
    { label: "Peru", key: "PE" },
    { label: "Philippines", key: "PH" },
    { label: "Pitcairn", key: "PN" },
    { label: "Poland", key: "PL" },
    { label: "Portugal", key: "PT" },
    { label: "Puerto Rico", key: "PR" },
    { label: "Qatar", key: "QA" },
    { label: "Reunion", key: "RE" },
    { label: "Romania", key: "RO" },
    { label: "Russia", key: "RU" },
    { label: "Rwanda", key: "RW" },
    { label: "Saint Helena", key: "SH" },
    { label: "Saint Kitts and Nevis", key: "KN" },
    { label: "Saint Lucia", key: "LC" },
    { label: "Saint Pierre and Miquelon", key: "PM" },
    { label: "Saint Vincent and the Grenadines", key: "VC" },
    { label: "Samoa", key: "WS" },
    { label: "San Marino", key: "SM" },
    { label: "Sao Tome and Principe", key: "ST" },
    { label: "Saudi Arabia", key: "SA" },
    { label: "Senegal", key: "SN" },
    { label: "Serbia and Montenegro (former)", key: "CS" },
    { label: "Seychelles", key: "SC" },
    { label: "Sierra Leone", key: "SL" },
    { label: "Singapore", key: "SG" },
    { label: "Slovakia", key: "SK" },
    { label: "Slovenia", key: "SI" },
    { label: "Solomon Islands", key: "SB" },
    { label: "Somalia", key: "SO" },
    { label: "South Africa", key: "ZA" },
    { label: "South Georgia and the South Sandwich Islands", key: "GS" },
    { label: "Spain", key: "ES" },
    { label: "Sri Lanka", key: "LK" },
    { label: "Sudan", key: "SD" },
    { label: "Suriname", key: "SR" },
    { label: "Svalbard and Jan Mayen", key: "SJ" },
    { label: "Eswatini", key: "SZ" },
    { label: "Sweden", key: "SE" },
    { label: "Switzerland", key: "CH" },
    { label: "Syria", key: "SY" },
    { label: "Taiwan", key: "TW" },
    { label: "Tajikistan", key: "TJ" },
    { label: "Tanzania", key: "TZ" },
    { label: "Thailand", key: "TH" },
    { label: "Timor-Leste", key: "TL" },
    { label: "Togo", key: "TG" },
    { label: "Tokelau", key: "TK" },
    { label: "Tonga", key: "TO" },
    { label: "Trinidad and Tobago", key: "TT" },
    { label: "Tunisia", key: "TN" },
    { label: "Turkey", key: "TR" },
    { label: "Turkmenistan", key: "TM" },
    { label: "Turks and Caicos Islands", key: "TC" },
    { label: "Tuvalu", key: "TV" },
    { label: "Uganda", key: "UG" },
    { label: "Ukraine", key: "UA" },
    { label: "United Arab Emirates", key: "AE" },
    { label: "United Kingdom", key: "GB" },
    { label: "United States", key: "US" },
    { label: "United States Minor Outlying Islands", key: "UM" },
    { label: "Uruguay", key: "UY" },
    { label: "Uzbekistan", key: "UZ" },
    { label: "Vanuatu", key: "VU" },
    { label: "Venezuela", key: "VE" },
    { label: "Vietnam", key: "VN" },
    { label: "Virgin Islands, British", key: "VG" },
    { label: "Virgin Islands, U.S.", key: "VI" },
    { label: "Wallis and Futuna", key: "WF" },
    { label: "Western Sahara", key: "EH" },
    { label: "Yemen", key: "YE" },
    { label: "Zambia", key: "ZM" },
    { label: "Zimbabwe", key: "ZW" }
];

const industryOptions = [
    { key: "", label: "Select an Industry" },
    { key: "Architecture and Engineering", label: "Architecture and Engineering" },
    { key: "Arts and Design", label: "Arts and Design" },
    { key: "Building and Grounds Cleaning", label: "Building and Grounds Cleaning" },
    { key: "Business and Financial", label: "Business and Financial" },
    { key: "Community and Social Service", label: "Community and Social Service" },
    {
        key: "Computer and Information Technology",
        label: "Computer and Information Technology"
    },
    { key: "Construction and Extraction", label: "Construction and Extraction" },
    { key: "Education, Training, and Library", label: "Education, Training, and Library" },
    { key: "Entertainment and Sports", label: "Entertainment and Sports" },
    { key: "Farming, Fishing, and Forestry", label: "Farming, Fishing, and Forestry" },
    { key: "Food Preparation and Serving", label: "Food Preparation and Serving" },
    { key: "Healthcare", label: "Healthcare" },
    {
        key: "Installation, Maintenance, and Repair",
        label: "Installation, Maintenance, and Repair"
    },
    { key: "Legal", label: "Legal" },
    {
        key: "Life, Physical, and Social Science",
        label: "Life, Physical, and Social Science"
    },
    { key: "Management", label: "Management" },
    { key: "Math", label: "Math" },
    { key: "Media and Communication", label: "Media and Communication" },
    { key: "Military", label: "Military" },
    {
        key: "Office and Administrative Support",
        label: "Office and Administrative Support"
    },
    { key: "Personal Care and Service", label: "Personal Care and Service" },
    { key: "Production", label: "Production" },
    { key: "Protective Service", label: "Protective Service" },
    { key: "Sales", label: "Sales" },
    {
        key: "Transportation and Material Moving",
        label: "Transportation and Material Moving"
    }
];

const regionPlaceholderField: FormSelect = {
    // Placeholder until the region options are loaded from the API.
    key: "Region",
    label: "Region",
    required: true,
    options: [],
    defaultOption: ""
};

const industryField = {
    key: "Industry",
    label: "Industry of Interest",
    required: true,
    options: industryOptions,
    defaultOption: ""
};

// The personal contact fields and the address section are shared by both registration forms.
const contactGroups = [
    {
        id: "group-3",
        fields: [
            {
                key: "First Name",
                label: "First Name",
                required: true,
                type: "text",
                placeholder: "First Name"
            },
            {
                key: "Last Name",
                label: "Last Name",
                required: true,
                type: "text",
                placeholder: "Last Name"
            }
        ]
    },
    {
        id: "group-4",
        fields: [
            {
                key: "Email",
                label: "Email",
                required: true,
                type: "email",
                placeholder: "youremail@example.com"
            },
            {
                key: "Phone",
                label: "Phone",
                required: false,
                type: "tel",
                placeholder: "Your Phone Number"
            }
        ]
    },
    {
        id: "group-5",
        fields: [
            {
                key: "Gender",
                label: "Gender",
                required: true,
                options: [
                    { key: "", label: "Select an option" },
                    { key: "Male", label: "Male" },
                    { key: "Female", label: "Female" },
                    { key: "Other", label: "Other / Prefer Not To Say" }
                ],
                defaultOption: ""
            },
            {
                key: "Birth Year",
                label: "Year of Birth",
                required: true,
                type: "number",
                placeholder: "Year Born"
            }
        ]
    }
];

const addressSection = {
    id: "address-info",
    groups: [
        {
            id: "group-1",
            fields: [
                {
                    key: "City",
                    label: "City",
                    required: true,
                    type: "text",
                    placeholder: "City"
                },
                {
                    key: "State Or Province",
                    label: "State/Province/Region",
                    required: true,
                    type: "text",
                    placeholder: "State/Province/Region"
                }
            ]
        },
        {
            id: "group-2",
            fields: [
                {
                    key: "Country",
                    label: "Country",
                    required: true,
                    options: countries,
                    defaultOption: ""
                },
                null
            ]
        }
    ]
};

const ypFormData: FormDef = {
    sections: [
        {
            id: "personal-info",
            groups: [
                {
                    id: "group-1",
                    fields: [industryField, regionPlaceholderField]
                },
                {
                    id: "group-2",
                    fields: [
                        null,
                        {
                            key: "Programs",
                            label: "Program(s) Applying For",
                            required: true,
                            options: [
                                { key: "", label: "Select a Program" },
                                {
                                    key: "Introduction to a Professional Program",
                                    label: "Introduction to a Professional Program"
                                },
                                {
                                    key: "Young Professionals Career Coaching Program",
                                    label: "Young Professionals Career Coaching Program"
                                },
                                {
                                    key: "Both the Introduction to a Professional Program and Young Professionals Career Coaching Program",
                                    label: "Both the Introduction to a Professional Program and Young Professionals Career Coaching Program"
                                }
                            ],
                            defaultOption: ""
                        }
                    ]
                },
                ...contactGroups
            ]
        },
        addressSection,
        {
            id: "education-info",
            groups: [
                {
                    id: "group-1",
                    fields: [
                        {
                            key: "Languages",
                            label: "Languages",
                            note: "Comma separated.",
                            required: true,
                            type: "text",
                            placeholder: "English, Spanish, etc."
                        },
                        {
                            key: "Education Level",
                            label: "Education Level",
                            required: false,
                            options: [
                                { key: "", label: "Select Education Level" },
                                { key: "Junior/Senior in High School", label: "Junior/Senior in High School" },
                                { key: "High School/GED", label: "High School/GED" },
                                { key: "Currently Attending Trade School", label: "Currently Attending Trade School" },
                                { key: "Graduated From Trade School", label: "Graduated From Trade School" },
                                { key: "Freshman/Sophomore In College", label: "Freshman/Sophomore In College" },
                                { key: "Junior In College", label: "Junior In College" },
                                { key: "Senior In College", label: "Senior In College" },
                                { key: "College Graduate", label: "College Graduate" },
                                { key: "Post Graduate Work", label: "Post Graduate Work" }
                            ],
                            defaultOption: ""
                        }
                    ]
                },
                {
                    id: "group-2",
                    fields: [
                        {
                            key: "Work Situation",
                            label: "Employment Status",
                            required: true,
                            options: [
                                { key: "", label: "Select Employment Status" },
                                { key: "Employed", label: "Employed" },
                                { key: "Unemployed", label: "Unemployed" }
                            ],
                            defaultOption: ""
                        },
                        {
                            key: "Graduation Date",
                            label: "Est. Graduation Date",
                            note: "If applicable.",
                            required: false,
                            type: "date"
                        }
                    ]
                }
            ]
        },
        {
            id: "essay-info",
            groups: [
                {
                    id: "group-1",
                    fields: [
                        {
                            key: "Interest",
                            label: "Interest",
                            note: "Please explain what interests you about this field.",
                            required: true,
                            type: "textarea",
                            placeholder: "I'm interested in..."
                        },
                        {
                            key: "Essay",
                            label: "Short Essay",
                            note: "Tell us about your career aspirations and how you believe this program will help you to achieve them. Detailed answers help our matching system.",
                            required: true,
                            type: "textarea",
                            placeholder: "I believe this program..."
                        }
                    ]
                },
                {
                    id: "group-2",
                    fields: [
                        {
                            key: "Resume",
                            label: "Resume",
                            note: "Please upload your resume, if possible. Only PDFs are currently accepted. Our matching system is much more effective when a resume is provided.",
                            required: false,
                            accept: ".pdf"
                        },
                        {
                            key: "LinkedIn",
                            label: "LinkedIn URL",
                            placeholder: "https://www.linkedin.com/in/...",
                            required: false,
                            type: "url"
                        }
                    ]
                }
            ]
        },
        {
            id: "signature-info",
            groups: [
                {
                    id: "group-1",
                    fields: [
                        {
                            key: "Signature",
                            label: "Signature",
                            note: "By signing (typing your legal name) in the space below, you are certifying that all the information contained in this application is correct and truthful. After registration, you will be contacted by a leader. Every effort will be made to match you with a Career Coach that has experience in your career field of interest. Our program runs on volunteers, so please be patient as we work to get you started.",
                            required: true,
                            type: "text",
                            placeholder: "Your Legal Name"
                        }
                    ]
                }
            ]
        }
    ],
    submitLabel: "Submit"
};

const coachFormData: FormDef = {
    sections: [
        {
            id: "personal-info",
            groups: [
                {
                    id: "group-1",
                    fields: [industryField, regionPlaceholderField]
                },
                {
                    id: "group-2",
                    fields: [
                        null,
                        {
                            key: "Register As",
                            label: "Register As",
                            required: true,
                            options: [
                                { key: "", label: "Select a Role" },
                                { key: "coach", label: "A Volunteer Coach Only" },
                                { key: "mentor", label: "A Mentor Only" },
                                { key: "coachmentor", label: "A Volunteer Coach and Mentor" }
                            ],
                            defaultOption: ""
                        }
                    ]
                },
                ...contactGroups
            ]
        },
        addressSection,
        {
            id: "employment-info",
            groups: [
                {
                    id: "group-1",
                    fields: [
                        {
                            key: "Languages",
                            label: "Languages",
                            note: "Comma separated.",
                            required: true,
                            type: "text",
                            placeholder: "English, Spanish, etc."
                        },
                        {
                            key: "Work Situation",
                            label: "Work Situation",
                            required: true,
                            options: [
                                { key: "", label: "Select Work Situation" },
                                { key: "Self Employed", label: "Self Employed" },
                                { key: "Employed Full-time", label: "Employed Full-time" },
                                { key: "Employed Part-time", label: "Employed Part-time" }
                            ],
                            defaultOption: ""
                        }
                    ]
                },
                {
                    id: "group-2",
                    fields: [
                        {
                            key: "Employment",
                            label: "Company",
                            required: false,
                            type: "text",
                            placeholder: "Your Company"
                        },
                        {
                            key: "Years Employed",
                            label: "Years Employed",
                            required: false,
                            type: "number",
                            placeholder: "Years Employed"
                        }
                    ]
                }
            ]
        },
        {
            id: "education-info",
            groups: [
                {
                    id: "group-1",
                    fields: [
                        {
                            key: "School",
                            label: "School",
                            required: false,
                            type: "text",
                            placeholder: "Enter School Name"
                        },
                        {
                            key: "Graduation Date",
                            label: "Year Completed",
                            required: false,
                            type: "number",
                            placeholder: "Year Completed"
                        }
                    ]
                },
                {
                    id: "group-2",
                    fields: [
                        {
                            key: "Degree",
                            label: "Degree",
                            required: false,
                            type: "text",
                            placeholder: "Your Degree"
                        },
                        null
                    ]
                }
            ]
        },
        {
            id: "additional-training-info",
            groups: [
                {
                    id: "group-1",
                    fields: [
                        {
                            key: "Additional Training",
                            label: "Additional Training and Education",
                            note: "Please explain what interests you about this field.",
                            required: false,
                            type: "textarea",
                            placeholder: "I'm interested in..."
                        }
                    ]
                },
                {
                    id: "group-2",
                    fields: [
                        {
                            key: "Biography",
                            label: "Biography",
                            note: "Write a short biography about yourself. This helps us find matches more efficiently.",
                            required: false,
                            type: "textarea",
                            placeholder: "I started my career by..."
                        }
                    ]
                },
                {
                    id: "group-3",
                    fields: [
                        {
                            key: "Resume",
                            label: "Resume",
                            note: "Please upload your resume, if possible. Only PDFs are currently accepted. Our matching system is much more effective when a resume is provided.",
                            required: false,
                            accept: ".pdf"
                        },
                        {
                            key: "LinkedIn",
                            label: "LinkedIn URL",
                            placeholder: "https://www.linkedin.com/in/...",
                            required: false,
                            type: "url"
                        }
                    ]
                }
            ]
        },
        {
            id: "signature-info",
            groups: [
                {
                    id: "group-1",
                    fields: [
                        {
                            key: "Signature",
                            label: "Signature",
                            note: "By signing (typing your legal name) in the space below, you are certifying that all the information contained in this application is correct and truthful. After registration, you will be contacted by a leader. Our program runs on volunteers, so please be patient as we work to get you started.",
                            required: true,
                            type: "text",
                            placeholder: "Your Legal Name"
                        }
                    ]
                }
            ]
        }
    ],
    submitLabel: "Submit"
};

const getRegionField = async (): Promise<FormSelect> => {
    const response = await fetch(`${apiUrl}/forms/groups`);
    if (!response.ok) {
        throw new Error("Could not load the region options.");
    }

    const groups = (await response.json()) as { id: string; name: string }[];
    const groupData = groups
        .toSorted((a, b) => a.name.localeCompare(b.name))
        .map((group) => ({ key: group.id, label: group.name }));

    return {
        key: "group_id",
        label: "Region",
        required: true,
        options: [{ key: "", label: "Select a Region" }, ...groupData],
        defaultOption: ""
    };
};

/**
Builds a registration form from its base definition, with the region options loaded from the API.
The base is cloned deeply, so generating a form never mutates the shared definitions.
 */
const generateForm = async (base: FormDef): Promise<FormDef> => {
    let regionField = regionPlaceholderField;
    try {
        regionField = await getRegionField();
    } catch (error) {
        console.error("Failed to load the region options.", error);
        toast.error("Could not load the region options. Please refresh the page.");
    }

    const formData = structuredClone(base);
    formData.sections[0].groups[0].fields[1] = regionField;

    return formData;
};

const generateYPForm = async (): Promise<FormDef> => generateForm(ypFormData);

const generateCoachForm = async (): Promise<FormDef> => generateForm(coachFormData);

export { generateCoachForm, generateYPForm };
