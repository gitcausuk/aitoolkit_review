(function(){
'use strict';
function draft(input){
 const d=input||{};const p=({'not-permitted':'none',limited:'limited',open:'open',integral:'integral',local:'local'})[d.permission]||d.permission;
 const declaration='';
 if(d.localWording && d.localWording.trim())return {wording:d.localWording,permitted:'[Use the permitted activities specified in the approved wording above.]',prohibited:'[Use the exclusions specified in the approved wording above.]',declaration,usesLocalWording:true};
 let permitted=d.allowed||'[List the permitted activities]',prohibited=d.excluded||'[List excluded activities or limits]',wording='';
 if(p==='none'){wording='Do not use AI to prepare or produce [name the assessed work or performance]. This restriction does not extend to general study or revision. [Clarify basic spelling and grammar checks and any authorised assistive functions.] Approved adjustments take precedence.';permitted='[State any expressly authorised exceptions or approved adjustments.]';prohibited='Generative AI use to prepare or produce the submitted work, except for expressly authorised exceptions or approved adjustments.';}
 if(p==='limited')wording='You may use AI for the following purposes: '+permitted+'.\nYou may not use it for: '+prohibited+'.\nFor example, [contrast one permitted use with a use that would replace your own reasoning].';
 if(p==='open')wording='You may use generative AI to support this assessment in the following ways: '+permitted+'.\nThe following limits apply: '+prohibited+'.\nYou are responsible for evaluating and checking AI-assisted content and for the submitted work.';
 if(p==='integral'){permitted=d.requirement||'[Identify the tool or service and required task]';wording='AI use is required for the following activity: '+permitted+'.\nExplain and evaluate its contribution in your submitted work as specified by the assessment brief. [State what evidence of evaluation is required and how it will be assessed under the approved criteria.]';}
 if(p==='integral') wording+='\n[Distinguish any other permitted uses from excluded uses. Explain access and what to do if the tool is unavailable.]';
 if(p==='open'||p==='limited') wording+='\n[Give the stages and explain what students do independently. Distinguish basic spelling and grammar checks from rewriting. Include the applicable declaration and adjustment wording from the current brief.]';
 if(!wording)throw Error('Choose an approach or supply approved local wording.');
 return {wording,permitted,prohibited,declaration,usesLocalWording:false};
}
window.ToolkitAIWording=Object.freeze({draft});
})();