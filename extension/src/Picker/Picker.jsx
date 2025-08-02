// I do not fucking know how to make it equal size based on the biggest element inside the flex
// Probably with grid
import styles from './Picker.module.css'
import PropTypes from 'prop-types'

function Picker({options, name, evenSpacing = false}){
    let divStyle = evenSpacing ? styles.pickerEqual : styles.picker;
    return(
        <div className = {divStyle}>
        {options.map((v, i) => (
            <label key={i} className={styles.pickerLabel}>
                <input type="radio" name={name} className={styles.pickerInput} defaultChecked={i === 0}/>{v}
            </label>
        ))}
        </div>
        
    );

}
Picker.propTypes = {
    options: PropTypes.array,
    name: PropTypes.name,
    evenSpacing: PropTypes.bool
}
export default Picker