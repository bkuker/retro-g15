
export default function assert(assertion: boolean, message: string){
    if ( !assertion ){
        //console.trace();
        throw {line: 1, message}
    }
}