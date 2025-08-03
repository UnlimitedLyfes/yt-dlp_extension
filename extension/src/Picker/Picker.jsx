// I do not fucking know how to make it equal size based on the biggest element inside the flex
// Probably with grid
import styles from './Picker.module.css'
import PropTypes from 'prop-types'


function Picker({options, name, evenSpacing = false, setState=null}){
    let divStyle = evenSpacing ? styles.pickerEqual : styles.picker; //Style of div affects children's styles too
    
    // Update parent state on which one is checked
    const handleInputChange = (e, v) => {
        if(setState && e.target.checked){
            setState(v)
            console.log(`handleInputChange: checkChange(${v})`)
        }
    }
    return(
        <div className = {divStyle}> 
        {options.map((v, i) => (
            <label key={i} className={styles.pickerLabel}>
                <input type="radio" name={name} className={styles.pickerInput} defaultChecked={i === 0} onChange={(e) => handleInputChange(e, v)}/>{v}
            </label>
        ))}
        </div>
        
    );

}
Picker.propTypes = {
    options: PropTypes.array,
    name: PropTypes.string,
    evenSpacing: PropTypes.bool
}
export default Picker