import {safePhotoUrl} from './records.js'
const marker='\n\nOptional location photo: '
export function suggestionDescription(description,photo,consent){
 const text=String(description??'').trim()
 if(text.length<10||text.length>900||text.includes(marker))throw new Error('Enter a location description of 10–900 characters.')
 const raw=String(photo??'').trim()
 if(!raw)return text
 const url=safePhotoUrl(raw)
 if(!url||url.length>500)throw new Error('Use a valid HTTPS photo link of at most 500 characters.')
 if(!consent)throw new Error('Confirm permission to share the location photo.')
 return text+marker+url
}
export function suggestionDetails(value){
 const text=String(value??'')
 const index=text.lastIndexOf(marker)
 if(index<0)return {description:text,photo:null}
 const photo=safePhotoUrl(text.slice(index+marker.length))
 return photo?{description:text.slice(0,index),photo}:{description:text,photo:null}
}
