import { json, randomHex, secureHeaders } from "./_lib.js";
const clean=(v,max=500)=>String(v??"").trim().slice(0,max);
export async function onRequestPost({request,env}){
 if(!secureHeaders(request))return json({error:"Request origin could not be verified."},403);
 let b;try{b=await request.json()}catch{return json({error:"Please check the form and try again."},400)}
 if(!b||typeof b!=="object"||Array.isArray(b))return json({error:"Please check the form and try again."},400)
 if(clean(b.website,200))return json({ok:true,message:"Application received."});
 const ip=request.headers.get("CF-Connecting-IP")||"unknown";
 const salt=env.RUBY_RATE_SALT||"freedom-public";
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(salt+":"+ip));
 const ipHash=Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("");
 await env.DB.prepare("INSERT INTO public_request_limits(id,ip_hash,route) VALUES(?,?,?)").bind(randomHex(16),ipHash,"professional-application").run();
 const ipRecent=await env.DB.prepare("SELECT COUNT(*) AS n FROM public_request_limits WHERE ip_hash=? AND route=? AND created_at>datetime('now','-15 minutes')").bind(ipHash,"professional-application").first();
 await env.DB.prepare("DELETE FROM public_request_limits WHERE created_at<datetime('now','-1 day')").run();
 if((ipRecent?.n||0)>5)return json({error:"Too many applications from this connection. Please try again in 15 minutes."},429);
 const supportingDocumentsUrl=clean(b.supportingDocumentsUrl,500);
 const fullName=clean(b.fullName,100),email=clean(b.email,254).toLowerCase(),applicantType=clean(b.applicantType,40),supportAreas=clean(b.supportAreas,700),serviceMode=clean(b.serviceMode,30),serviceType=clean(b.serviceType,40),contactMethod=clean(b.publicContactMethod,20);
 const fee=b.sessionFee===""||b.sessionFee==null?null:Number(b.sessionFee);
 if(supportingDocumentsUrl){let u;try{u=new URL(supportingDocumentsUrl)}catch{return json({error:"Enter a valid Google Drive sharing link, or leave it blank."},400)}if(u.protocol!=="https:"||!["drive.google.com","docs.google.com"].includes(u.hostname.toLowerCase()))return json({error:"Supporting documents link must be a Google Drive link, or leave it blank."},400);}
 if(!fullName||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||!applicantType||!supportAreas||!serviceMode||!serviceType)return json({error:"Please complete all required fields with a valid email."},400);
 if(applicantType==="professional"&&(!clean(b.qualifications,500)||!clean(b.registrationBody,200)||!clean(b.registrationNumber,100)))return json({error:"Qualified professionals must provide their qualifications, registration/licensing body and professional registration number."},400);
 if(!["professional","peer","volunteer"].includes(applicantType)||!["online","in-person","both"].includes(serviceMode)||!["volunteer","paid","education","combined"].includes(serviceType))return json({error:"Please select valid application options."},400);
 if(b.consentPrivacy!==true||b.consentVerification!==true)return json({error:"Please confirm the privacy notice and verification consent."},400);
 if(b.publicListingConsent===true&&(!["email","phone"].includes(contactMethod)||(contactMethod==="phone"&&!clean(b.phone,25))))return json({error:"Choose a valid public contact method and provide its contact detail."},400);
 if(fee!==null&&(!Number.isInteger(fee)||fee<100||fee>5000))return json({error:"Session fee must be ₹100–₹5,000, or leave blank for volunteer contributions."},400);
 const recent=await env.DB.prepare("SELECT COUNT(*) AS n FROM professional_applications WHERE email=? AND submitted_at>datetime('now','-1 day')").bind(email).first();
 if((recent?.n||0)>=3)return json({error:"Maximum applications for this email today. Please try tomorrow."},429);
 const years=b.experienceYears===""||b.experienceYears==null?null:Number(b.experienceYears);
 if(years!==null&&(!Number.isInteger(years)||years<0||years>60))return json({error:"Enter experience from 0 to 60 years."},400);
 const id=randomHex(16);
 await env.DB.prepare(`INSERT INTO professional_applications(id,full_name,email,phone,applicant_type,qualifications,registration_body,registration_number,experience_years,support_areas,languages,location,service_mode,availability,service_type,bio,supporting_documents_url,consent_privacy,consent_verification,public_listing_consent,public_contact_method,session_fee) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,1,1,?,?,?)`).bind(id,fullName,email,clean(b.phone,25)||null,applicantType,clean(b.qualifications,500)||null,clean(b.registrationBody,200)||null,clean(b.registrationNumber,100)||null,years,supportAreas,clean(b.languages,200)||null,clean(b.location,120)||null,serviceMode,clean(b.availability,200)||null,serviceType,clean(b.bio,700)||null,supportingDocumentsUrl||null,b.publicListingConsent===true?1:0,b.publicListingConsent===true?contactMethod:null,fee).run();
 return json({ok:true,applicationId:id,message:"Application received for manual review."},201);
}